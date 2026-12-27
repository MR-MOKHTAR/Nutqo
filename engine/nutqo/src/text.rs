//! Turns tinyasr's words into running text.

use tinyasr::Word;

/// Appends words to `out`, with a space before each one that needs it.
///
/// Paragraph breaks arrive as words of their own ("\n", "\n\n"), and nothing goes between a break
/// and the word after it.
pub fn push_words(out: &mut String, words: &[Word]) {
    for w in words {
        if !w.join && !out.is_empty() && !out.ends_with('\n') && !w.text.starts_with('\n') {
            out.push(' ');
        }
        out.push_str(&w.text);
    }
}

pub fn words_text(words: &[Word]) -> String {
    let mut s = String::new();
    push_words(&mut s, words);
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    fn w(text: &str, join: bool) -> Word {
        Word { text: text.into(), start: 0.0, end: 0.0, join }
    }

    #[test]
    fn spaces_and_paragraphs() {
        let words = [w("سلام،", false), w("خوبی؟", false), w("\n\n", true), w("بله.", false), w("a", false), w("b", true)];
        assert_eq!(words_text(&words), "سلام، خوبی؟\n\nبله. ab");
    }

    #[test]
    fn continues_earlier_text() {
        let mut s = String::from("یک");
        push_words(&mut s, &[w("دو", false)]);
        assert_eq!(s, "یک دو");
    }
}
