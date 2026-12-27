//! Transcribes WAV files with the same code the app uses, for tests and for trying a model.
//!
//! nutqo-cli MODEL.tzf silero_vad.onnx tinypar.tpar LANG file|live FILE.wav...
//!
//! Prints one line per file: name, tab, text (line breaks as spaces). Timings go to stderr.

use std::path::Path;
use std::process::ExitCode;
use std::time::Instant;

use nutqo_engine::cpu;
use nutqo_engine::engine::{FileJob, Live, Model};
use nutqo_engine::resample::Resampler;

/// 16-bit PCM WAV, mixed down to mono.
fn read_wav(path: &str) -> Result<(u32, Vec<f32>), String> {
    let b = std::fs::read(path).map_err(|e| format!("{path}: {e}"))?;
    if b.len() < 12 || &b[..4] != b"RIFF" || &b[8..12] != b"WAVE" {
        return Err(format!("{path}: not a WAV file"));
    }
    let (mut at, mut fmt) = (12, None);
    while at + 8 <= b.len() {
        let size = u32::from_le_bytes(b[at + 4..at + 8].try_into().unwrap()) as usize;
        let body = &b[at + 8..(at + 8 + size).min(b.len())];
        match &b[at..at + 4] {
            b"fmt " if body.len() >= 16 => {
                let u16_at = |i: usize| u16::from_le_bytes([body[i], body[i + 1]]);
                if u16_at(14) != 16 {
                    return Err(format!("{path}: only 16-bit PCM"));
                }
                fmt = Some((u16_at(2) as usize, u32::from_le_bytes(body[4..8].try_into().unwrap())));
            }
            b"data" => {
                let (ch, rate) = fmt.ok_or_else(|| format!("{path}: no format"))?;
                let pcm = body
                    .chunks_exact(2 * ch.max(1))
                    .map(|f| f.chunks_exact(2).map(|s| i16::from_le_bytes([s[0], s[1]]) as f32 / 32768.0).sum::<f32>() / ch as f32)
                    .collect();
                return Ok((rate, pcm));
            }
            _ => {}
        }
        at += 8 + size + size % 2;
    }
    Err(format!("{path}: no audio"))
}

fn run() -> Result<(), String> {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let [asr, vad, para, lang, mode, files @ ..] = a.as_slice() else {
        return Err("usage: nutqo-cli MODEL.tzf silero_vad.onnx tinypar.tpar LANG file|live FILE.wav...".into());
    };
    let threads = cpu::pin_to_big_cores();
    let t = Instant::now();
    let model = Model::load(Path::new(asr), Path::new(vad), Some(Path::new(para)), threads)?;
    eprintln!("{} loaded in {:.2} s, {threads} thread(s), languages: {}", std::env::consts::ARCH, t.elapsed().as_secs_f32(), model.langs().join(", "));
    for f in files {
        let (rate, pcm) = read_wav(f)?;
        let secs = pcm.len() as f32 / rate as f32;
        let t = Instant::now();
        let text = if mode == "live" {
            let mut s = Live::new(&model, lang, false)?;
            let mut r = Resampler::new(rate).ok_or("unsupported sample rate")?;
            let mut x = Vec::new();
            r.push(&pcm, &mut x);
            r.finish(&mut x);
            for c in x.chunks(1_600) {
                s.push(c);
            }
            s.finish();
            s.text().to_string()
        } else {
            let mut j = FileJob::new(&model, lang, rate)?;
            for c in pcm.chunks(rate as usize) {
                j.push(c);
                while j.next_piece().is_some() {}
            }
            j.finish();
            while j.next_piece().is_some() {}
            j.text().to_string()
        };
        let took = t.elapsed().as_secs_f32();
        let name = Path::new(f).file_name().unwrap_or_default().to_string_lossy();
        println!("{name}\t{}", text.replace('\n', " "));
        eprintln!("{name}: {secs:.1} s of audio in {took:.2} s ({:.0}x real time)", secs / took);
    }
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}
