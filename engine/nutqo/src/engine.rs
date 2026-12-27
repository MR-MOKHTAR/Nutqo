//! A loaded model, a live session and a file transcription, each owning what it needs.

use std::path::Path;
use std::sync::Arc;
use std::time::Instant;

use tinyasr::{DEFAULT_BEAM, Event, Models, Options, Session, Transcription};

use crate::resample::Resampler;
use crate::text::{push_words, words_text};

pub struct Model(Arc<Models>);

impl Model {
    pub fn load(asr: &Path, vad: &Path, para: Option<&Path>, threads: usize) -> Result<Model, String> {
        let mut m = Models::load_file(asr, vad)?;
        m.set_para_file(para)?;
        m.set_threads(threads);
        Ok(Model(Arc::new(m)))
    }

    pub fn langs(&self) -> Vec<&str> {
        self.0.langs()
    }
}

/// The models behind `m`, with their lifetime left out.
///
/// SAFETY: the caller keeps the returned `Arc` in the same struct as whatever borrows the
/// reference, declared after it, so the borrower is dropped first. The models sit on the heap and
/// are never moved or changed while an `Arc` exists.
unsafe fn borrow(m: &Model) -> (&'static Models, Arc<Models>) {
    let keep = m.0.clone();
    (unsafe { &*Arc::as_ptr(&keep) }, keep)
}

fn resampler(in_rate: u32) -> Result<Resampler, String> {
    Resampler::new(in_rate).ok_or_else(|| format!("unsupported sample rate: {in_rate}"))
}

/// What changed on screen after some live audio.
#[derive(Default, Debug, PartialEq)]
pub struct Update {
    /// Final text to put after the earlier final text (with its leading space, if any).
    pub append: String,
    /// The whole final text, replacing all of it. Comes once, at the end.
    pub replace: Option<String>,
    /// Text that may still change; replaces the previous one. None: as before.
    pub partial: Option<String>,
}

pub struct Live {
    session: Session<'static>,
    _models: Arc<Models>,
    resampler: Resampler,
    pcm: Vec<f32>,
    /// All final text so far, to know whether a space is due.
    text: String,
}

impl Live {
    pub fn new(m: &Model, lang: &str, in_rate: u32, low_cpu: bool) -> Result<Live, String> {
        let resampler = resampler(in_rate)?;
        let t0 = Instant::now();
        let opt = Options { clock: Some(Box::new(move || t0.elapsed().as_secs_f64())), low_cpu, ..Options::default() };
        // SAFETY: `_models` is declared after `session`; see `borrow`.
        let (models, keep) = unsafe { borrow(m) };
        Ok(Live { session: Session::new(models, lang, opt)?, _models: keep, resampler, pcm: Vec::new(), text: String::new() })
    }

    /// Feeds mono audio at the rate given to `new`.
    pub fn push(&mut self, pcm: &[f32]) -> Update {
        self.pcm.clear();
        self.resampler.push(pcm, &mut self.pcm);
        let ev = self.session.push(&self.pcm);
        self.update(ev)
    }

    pub fn finish(&mut self) -> Update {
        self.pcm.clear();
        self.resampler.finish(&mut self.pcm);
        let mut ev = self.session.push(&self.pcm);
        ev.extend(self.session.finish());
        self.update(ev)
    }

    pub fn text(&self) -> &str {
        &self.text
    }

    fn update(&mut self, events: Vec<Event>) -> Update {
        let mut u = Update::default();
        for e in events {
            match e {
                Event::Commit(ws) => {
                    let from = self.text.len();
                    push_words(&mut self.text, &ws);
                    u.append.push_str(&self.text[from..]);
                }
                Event::Replace(ws) => {
                    self.text = words_text(&ws);
                    u.append.clear();
                    u.replace = Some(self.text.clone());
                }
                Event::Partial { open, tail } => {
                    let mut s = words_text(&open);
                    push_words(&mut s, &tail);
                    u.partial = Some(s);
                }
                Event::Eou { .. } => {}
            }
        }
        u
    }
}

pub struct FileJob {
    job: Transcription<'static>,
    _models: Arc<Models>,
    resampler: Resampler,
    pcm: Vec<f32>,
    text: String,
}

impl FileJob {
    pub fn new(m: &Model, lang: &str, in_rate: u32) -> Result<FileJob, String> {
        let resampler = resampler(in_rate)?;
        // SAFETY: `_models` is declared after `job`; see `borrow`.
        let (models, keep) = unsafe { borrow(m) };
        Ok(FileJob { job: Transcription::new(models, lang, DEFAULT_BEAM)?, _models: keep, resampler, pcm: Vec::new(), text: String::new() })
    }

    /// Feeds mono audio at the rate given to `new`.
    pub fn push(&mut self, pcm: &[f32]) {
        self.pcm.clear();
        self.resampler.push(pcm, &mut self.pcm);
        self.job.push(&self.pcm);
    }

    pub fn finish(&mut self) {
        self.pcm.clear();
        self.resampler.finish(&mut self.pcm);
        self.job.push(&self.pcm);
        self.job.finish();
    }

    /// The next piece of text, to put right after the earlier ones; None when it needs more audio
    /// (after `finish`: when all is done).
    pub fn next_piece(&mut self) -> Option<String> {
        let ws = self.job.next()?;
        let from = self.text.len();
        push_words(&mut self.text, &ws);
        Some(self.text[from..].to_string())
    }

    /// How far recognition has come, in seconds of audio.
    pub fn position(&self) -> f32 {
        self.job.position()
    }

    pub fn text(&self) -> &str {
        &self.text
    }
}
