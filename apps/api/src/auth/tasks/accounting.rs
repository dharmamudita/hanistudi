//! Deterministic checks on the actual transcription, independent of the model's score.
use serde::Serialize;

#[derive(Default, Serialize)]
pub(super) struct Checks {
    #[serde(skip)]
    journals: Vec<Journal>,
    pub notes: Vec<String>,
    pub mismatch: bool,
    pub uncertain: bool,
    pub balanced_table: bool,
    pub unbalanced_table: bool,
}

#[derive(Default)]
struct Journal {
    sums: [i128; 2],
    entries: Vec<(String, i128, i128)>,
}

impl Checks {
    pub(super) fn compare_journal(&mut self, key: &Self) {
        if !key.balanced_table || key.unbalanced_table {
            return;
        }
        self.mismatch |= self.unbalanced_table;
        let ([actual], [expected]) = (self.journals.as_slice(), key.journals.as_slice()) else {
            return;
        };
        if expected.entries.is_empty() {
            return;
        }
        if actual.sums != expected.sums {
            self.mismatch = true;
            self.notes.push(format!(
                "Total berbeda dari acuan. Debit acuan {} dan kredit acuan {}.",
                display(expected.sums[0]),
                display(expected.sums[1])
            ));
        }
        if actual.entries.is_empty() || actual.entries == expected.entries {
            return;
        }
        if actual
            .entries
            .iter()
            .map(|e| &e.0)
            .eq(expected.entries.iter().map(|e| &e.0))
        {
            self.mismatch = true;
            for ((name, d, c), (_, kd, kc)) in actual
                .entries
                .iter()
                .zip(&expected.entries)
                .filter(|(a, b)| a != b)
                .take(4)
            {
                self.notes.push(format!(
                    "Akun {name} tercatat debit {} dan kredit {}. Acuan debit {} dan kredit {}.",
                    display(*d),
                    display(*c),
                    display(*kd),
                    display(*kc)
                ));
            }
        } else {
            self.notes.push("Daftar akun berbeda dari acuan. Periksa akun yang terlewat, tambahan, dan istilah yang setara.".into());
        }
    }
}

// Fixed-point hundredths. Do not silently interpret an ambiguous separator.
fn amount(raw: &str) -> Option<i128> {
    let raw = raw.trim();
    let raw = raw
        .strip_prefix("Rp")
        .or_else(|| raw.strip_prefix("rp"))
        .unwrap_or(raw)
        .trim();
    let (whole, fraction) = raw.split_once(',').unwrap_or((raw, "00"));
    if !(1..=2).contains(&fraction.len()) || !fraction.bytes().all(|v| v.is_ascii_digit()) {
        return None;
    }
    let mut groups = whole.split('.');
    let first = groups.next()?;
    if first.is_empty() || (whole.contains('.') && first.len() > 3) || groups.any(|v| v.len() != 3)
    {
        return None;
    }
    let digits = whole.replace('.', "");
    if digits.len() > 16 || !digits.bytes().all(|v| v.is_ascii_digit()) {
        return None;
    }
    Some(
        digits.parse::<i128>().ok()? * 100
            + fraction.parse::<i128>().ok()? * if fraction.len() == 1 { 10 } else { 1 },
    )
}
fn display(n: i128) -> String {
    let digits = (n.abs() / 100).to_string();
    let mut result = String::new();
    if n < 0 {
        result.push('-');
    }
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            result.push('.');
        }
        result.push(c);
    }
    if n % 100 != 0 {
        result.push_str(&format!(",{:02}", n.abs() % 100));
    }
    result
}

fn equation(line: &str) -> Option<(i128, i128)> {
    let (expr, result) = line.split_once('=')?;
    let result = amount(result)?;
    for op in ['+', '-', '×', 'x', '*', '÷', '/'] {
        let Some((a, b)) = expr.split_once(op) else {
            continue;
        };
        let (a, b) = (a.trim(), b.trim());
        let percent = a.ends_with('%') || b.ends_with('%');
        if percent && (!matches!(op, '×' | 'x' | '*') || a.ends_with('%') && b.ends_with('%')) {
            return None;
        }
        let a = amount(a.strip_suffix('%').unwrap_or(a))?;
        let b = amount(b.strip_suffix('%').unwrap_or(b))?;
        let (n, d) = match op {
            '+' => (a + b, 1),
            '-' => (a - b, 1),
            '÷' | '/' if b != 0 => (a * 100, b),
            '×' | 'x' | '*' => (a * b, if percent { 10000 } else { 100 }),
            _ => return None,
        };
        // Leave non-exact division and rounding policies to the rubric.
        return (n % d == 0).then_some((n / d, result));
    }
    None
}
fn cells(line: &str) -> Vec<&str> {
    let line = line.strip_prefix('|').unwrap_or(line);
    line.strip_suffix('|')
        .unwrap_or(line)
        .split('|')
        .map(str::trim)
        .collect()
}
fn separator(row: &[&str]) -> bool {
    row.iter()
        .all(|s| s.contains('-') && s.chars().all(|c| matches!(c, '-' | ':')))
}
fn column(s: &str) -> &str {
    s.split_whitespace().next().unwrap_or("")
}
fn entry(s: &str) -> Option<i128> {
    if matches!(s, "" | "-" | "—" | "–") {
        Some(0)
    } else {
        amount(s)
    }
}
pub(super) fn check(text: &str) -> Checks {
    let mut checks = Checks::default();
    let mut lines = text.lines().map(str::trim).peekable();
    while let Some(line) = lines.next() {
        if !line.starts_with('|') {
            if let Some((expected, actual)) = equation(line) {
                checks.mismatch |= expected != actual;
                checks
                    .notes
                    .push(format!("{} → hasil hitung {}", line, display(expected)));
            }
            continue;
        }
        let header = cells(line);
        let debit = header
            .iter()
            .position(|s| matches!(column(s).to_lowercase().as_str(), "debit" | "debet"));
        let credit = header
            .iter()
            .position(|s| column(s).eq_ignore_ascii_case("kredit"));
        let account = header.iter().position(|s| {
            matches!(
                s.to_lowercase().as_str(),
                "akun" | "nama akun" | "perkiraan" | "nama perkiraan" | "keterangan"
            )
        });
        let mut entries = Vec::new();
        let mut rows = 0;
        let mut sums = [0i128; 2];
        let mut written = None;
        while let Some(row) = lines.next_if(|s| s.starts_with('|')) {
            let fields = cells(row);
            if fields.len() != header.len() || !row.ends_with('|') {
                checks.uncertain = true;
                continue;
            }
            if rows == 0 && separator(&fields) {
                continue;
            }
            rows += 1;
            let (Some(d), Some(c)) = (debit, credit) else {
                continue;
            };
            let (Some(left), Some(right)) = (entry(fields[d]), entry(fields[c])) else {
                checks.uncertain = true;
                continue;
            };
            let total = fields.iter().enumerate().any(|(i, s)| {
                i != d
                    && i != c
                    && matches!(
                        s.to_lowercase().as_str(),
                        "total" | "jumlah" | "total akhir" | "jumlah akhir"
                    )
            });
            if total {
                if written.replace([left, right]).is_some() {
                    checks.uncertain = true;
                }
            } else {
                if let Some(i) = account {
                    let name = fields[i]
                        .split_whitespace()
                        .collect::<Vec<_>>()
                        .join(" ")
                        .to_lowercase();
                    if !matches!(name.as_str(), "" | "-") || left != 0 || right != 0 {
                        entries.push((name, left, right));
                    }
                }
                sums[0] += left;
                sums[1] += right;
            }
        }
        if rows == 0 || header.len() < 2 || !line.ends_with('|') {
            checks.uncertain = true;
        }
        if debit.is_some() && credit.is_some() {
            entries.sort_unstable();
            checks.journals.push(Journal { sums, entries });
            let diff = (sums[0] - sums[1]).abs();
            checks.unbalanced_table |= diff != 0;
            checks.balanced_table |= diff == 0 && sums[0] > 0;
            checks.notes.push(format!(
                "Debit {} · Kredit {} · Selisih {}",
                display(sums[0]),
                display(sums[1]),
                display(diff)
            ));
            if written.is_some_and(|v| v != sums) {
                checks.mismatch = true;
                checks
                    .notes
                    .push("Total tertulis berbeda dari penjumlahan baris.".into());
            }
        }
    }
    checks
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn check_journal() {
        let s="| Akun | Debit (Rp) | Kredit |\n|---|---:|---:|\n| Kas | Rp 1.000.000,50 | |\n| Modal | - | 1.000.000,50 |\n| Total | 1.000.000,50 | 1.000.000,50 |";
        let good = check(s);
        assert!(good.balanced_table && !good.mismatch && !good.uncertain);
        let bad = check(&s.replace("Modal | - | 1.000.000,50", "Modal | - | 900.000,50"));
        assert!(!bad.balanced_table && bad.mismatch && bad.notes[0].contains("Selisih 100.000"));
        assert!(check(&s.replace("Modal | - |", "Modal |")).uncertain);
        assert!(check(&s.replace("Rp 1.000.000,50", "1.00?.000")).uncertain);
    }
    #[test]
    fn balanced_is_not_sufficient() {
        let key = check("| Akun | Debit | Kredit |\n| Kas | 100 | - |\n| Modal | - | 100 |");
        let compare = |rows: &str| {
            let mut actual = check(&format!("| Nama Akun | Debet | Kredit |\n{rows}"));
            actual.compare_journal(&key);
            actual
        };
        assert!(!compare("| MODAL | 0 | 100 |\n| Kas | 100 | - |").mismatch);
        assert!(compare("| Modal | 100 | - |\n| Kas | - | 100 |").mismatch);
        assert!(compare("| Modal | - | 90 |\n| Kas | 90 | - |").mismatch);
        assert!(compare("| Modal pemilik | - | 100 |\n| Kas | 100 | - |")
            .notes
            .iter()
            .any(|n| n.contains("setara")));
    }
    #[test]
    fn exact_operations() {
        assert!(check("Rp10.000.000 + 2.000.000 = 11.000.000").mismatch);
        assert_eq!(
            equation("12,5% × 2.000.000 = 250.000"),
            Some((25000000, 25000000))
        );
        assert_eq!(equation("0,1 + 0,2 = 0,30"), Some((30, 30)));
        assert_eq!(equation("1 / 3 = 0,33"), None);
        assert_eq!(equation("10 / 0 = 0"), None);
        assert_eq!(amount("12.34"), None);
    }
}
