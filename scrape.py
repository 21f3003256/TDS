"""
Scrape all <table> elements on each seeded js_table page, sum every number
found, and print per-seed and grand totals to stdout (captured in the
GitHub Action log).
"""
import re
from playwright.sync_api import sync_playwright

SEEDS = range(70, 80)  # 70..79 inclusive
URL_TMPL = "https://sanand0.github.io/tdsdata/js_table/?seed={seed}"

# Matches ints/decimals, optional leading minus, optional thousands commas
NUM_RE = re.compile(r"-?\d[\d,]*\.?\d*")

def numbers_in_text(text):
    out = []
    for tok in NUM_RE.findall(text):
        cleaned = tok.replace(",", "")
        if cleaned in ("", "-", "."):
            continue
        out.append(float(cleaned))
    return out

def sum_tables_on_page(page, url):
    page.goto(url)
    page.wait_for_selector("table", timeout=15000)
    page.wait_for_load_state("networkidle")

    total = 0.0
    tables = page.locator("table")
    for i in range(tables.count()):
        table_text = tables.nth(i).inner_text()
        total += sum(numbers_in_text(table_text))
    return total

def main():
    grand_total = 0.0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        for seed in SEEDS:
            url = URL_TMPL.format(seed=seed)
            s = sum_tables_on_page(page, url)
            grand_total += s
            print(f"seed {seed}: {s}")
        browser.close()

    print("---")
    print(f"TOTAL SUM: {grand_total}")

if __name__ == "__main__":
    main()
