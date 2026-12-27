//! Streaming resampler to 16 kHz: a polyphase windowed-sinc low-pass, fed in chunks of any size.

pub const OUT_RATE: u32 = 16_000;
/// Half width of the filter in periods of the lower of the two rates.
const ZEROS: f64 = 16.0;
/// Pass band as a share of the lower Nyquist frequency; the rest is the transition band.
const ROLLOFF: f64 = 0.94;

pub struct Resampler {
    /// Input steps per `l` output steps (both divided by their gcd).
    m: u64,
    l: u64,
    half: usize,
    /// `l` phases of `2 * half` taps each. Empty when the input is already at 16 kHz.
    taps: Vec<f32>,
    /// Input samples from absolute position `base` on.
    buf: Vec<f32>,
    base: i64,
    pushed: u64,
    produced: u64,
}

fn gcd(a: u64, b: u64) -> u64 {
    if b == 0 { a } else { gcd(b, a % b) }
}

impl Resampler {
    /// None for a rate no real recording has.
    pub fn new(in_rate: u32) -> Option<Resampler> {
        if !(4_000..=768_000).contains(&in_rate) {
            return None;
        }
        let g = gcd(in_rate as u64, OUT_RATE as u64);
        let (m, l) = (in_rate as u64 / g, OUT_RATE as u64 / g);
        let mut r = Resampler { m, l, half: 0, taps: Vec::new(), buf: Vec::new(), base: 0, pushed: 0, produced: 0 };
        if m == l {
            return Some(r);
        }
        let ratio = (OUT_RATE as f64 / in_rate as f64).min(1.0);
        let cutoff = ratio * ROLLOFF;
        let half = (ZEROS / ratio).ceil() as usize;
        r.half = half;
        r.taps = Vec::with_capacity(l as usize * 2 * half);
        for phase in 0..l {
            let frac = phase as f64 / l as f64;
            let row: Vec<f64> = (0..2 * half)
                .map(|k| {
                    // distance from the output instant to input sample k of the window
                    let x = k as f64 - (half as f64 - 1.0) - frac;
                    let sinc = if x == 0.0 { 1.0 } else { (std::f64::consts::PI * cutoff * x).sin() / (std::f64::consts::PI * cutoff * x) };
                    let t = (x / half as f64).clamp(-1.0, 1.0);
                    let window = 0.42 + 0.5 * (std::f64::consts::PI * t).cos() + 0.08 * (2.0 * std::f64::consts::PI * t).cos();
                    sinc * window
                })
                .collect();
            let sum: f64 = row.iter().sum();
            r.taps.extend(row.iter().map(|v| (v / sum) as f32));
        }
        r.buf = vec![0.0; half - 1];
        r.base = -(half as i64 - 1);
        Some(r)
    }

    /// Feeds mono samples and appends what is ready to `out`.
    pub fn push(&mut self, pcm: &[f32], out: &mut Vec<f32>) {
        if self.taps.is_empty() {
            out.extend_from_slice(pcm);
            return;
        }
        self.pushed += pcm.len() as u64;
        self.buf.extend_from_slice(pcm);
        self.run(u64::MAX, out);
    }

    /// The end of the audio: appends the last samples.
    pub fn finish(&mut self, out: &mut Vec<f32>) {
        if self.taps.is_empty() {
            return;
        }
        let total = (self.pushed * self.l).div_ceil(self.m);
        self.buf.resize(self.buf.len() + self.half + 1, 0.0);
        self.run(total, out);
    }

    fn run(&mut self, limit: u64, out: &mut Vec<f32>) {
        let width = 2 * self.half;
        let start_of = |n: u64| (n * self.m / self.l) as i64 - (self.half as i64 - 1);
        while self.produced < limit {
            let from = (start_of(self.produced) - self.base) as usize;
            let Some(x) = self.buf.get(from..from + width) else { break };
            let phase = (self.produced * self.m % self.l) as usize;
            let h = &self.taps[phase * width..(phase + 1) * width];
            out.push(x.iter().zip(h).map(|(a, b)| a * b).sum());
            self.produced += 1;
        }
        let drop = ((start_of(self.produced) - self.base).max(0) as usize).min(self.buf.len());
        self.buf.drain(..drop);
        self.base += drop as i64;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sine(rate: u32, hz: f64, secs: f64) -> Vec<f32> {
        (0..(rate as f64 * secs) as usize).map(|i| (2.0 * std::f64::consts::PI * hz * i as f64 / rate as f64).sin() as f32 * 0.5).collect()
    }

    fn all(rate: u32, x: &[f32], chunk: usize) -> Vec<f32> {
        let mut r = Resampler::new(rate).unwrap();
        let mut out = Vec::new();
        for c in x.chunks(chunk) {
            r.push(c, &mut out);
        }
        r.finish(&mut out);
        out
    }

    #[test]
    fn keeps_speech_band() {
        for rate in [8_000, 11_025, 22_050, 24_000, 32_000, 44_100, 48_000, 96_000] {
            let got = all(rate, &sine(rate, 1_000.0, 1.0), 1_000);
            let want = sine(OUT_RATE, 1_000.0, 1.0);
            assert_eq!(got.len(), want.len(), "{rate}");
            let worst = got[200..15_800].iter().zip(&want[200..]).map(|(a, b)| (a - b).abs()).fold(0.0, f32::max);
            assert!(worst < 0.003, "{rate}: {worst}");
        }
    }

    #[test]
    fn removes_what_would_alias() {
        let got = all(48_000, &sine(48_000, 10_000.0, 1.0), 4_096);
        let peak = got[200..15_800].iter().fold(0.0f32, |a, b| a.max(b.abs()));
        assert!(peak < 0.001, "{peak}");
    }

    #[test]
    fn chunk_size_does_not_matter() {
        let x = sine(44_100, 440.0, 0.5);
        assert_eq!(all(44_100, &x, 7), all(44_100, &x, 100_000));
    }

    #[test]
    fn passes_16k_through_and_rejects_nonsense() {
        let x = sine(16_000, 440.0, 0.1);
        assert_eq!(all(16_000, &x, 100), x);
        assert!(Resampler::new(0).is_none());
    }
}
