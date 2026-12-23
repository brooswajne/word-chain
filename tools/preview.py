"""Make a copy of the site that is safe to publish as a playable test page.

Usage: python3 tools/preview.py <site-dir> <new-outdir> "<what is being tried out>"
Copies the committed code only. Removes the visitor counter and the tags that claim to be the real site.
"""
import html, pathlib, re, subprocess, sys

site, out, what = sys.argv[1], pathlib.Path(sys.argv[2]), html.escape(sys.argv[3])
out.mkdir(parents=True)                                     # fails if it exists, so old files can't linger
tar = subprocess.run(['git', '-C', site, 'archive', 'HEAD', 'index.html', 'solo.html', 'solo.js', 'style.css', 'js', 'data'],
                     check=True, capture_output=True).stdout
subprocess.run(['tar', '-x', '-C', str(out)], input=tar, check=True)

def swap(pattern, new, text):
    text, n = re.subn(pattern, lambda m: new, text, flags=re.S)
    assert n, f'nothing matched {pattern}: the page has changed, so update this script'
    return text

for name, mode in (('index.html', 'against the computer'), ('solo.html', 'solo')):
    page = (out / name).read_text()
    page = swap(r'<script data-goatcounter.*?</script>\n', '', page)
    page = swap(r'<script type="application/ld\+json">.*?</script>\n', '', page)
    page = swap(r'<(?:link rel="canonical"|meta (?:property="og:|name="twitter:|name="description"))[^>]*>\n', '', page)
    page = swap(r'\?v=\d+', '', page)
    page = swap(r'<title>.*?</title>', f'<title>Word Chain preview: {what}</title>\n<meta name="claude:search" content='
                f'"Playable test build of the Word Chain word game, played {mode}. Trying out: {what}.">', page)
    page = swap(r'Small print: this page counts visits.*?other sites\.',
                'Test build of a proposed change, not the real site. Visits are not counted.', page)
    assert 'goatcounter' not in page.lower()
    (out / name).write_text(page)
print(*sorted(str(f.relative_to(out)) for f in out.rglob('*') if f.is_file()), sep='\n')
