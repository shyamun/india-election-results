"""Polite HTTP fetching: robots.txt, a pause between requests, retries.

Standard library only, so the scraper runs anywhere Python 3.9+ does.
"""

import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser

USER_AGENT = "india-election-results/1.0 (open election data scraper; python-urllib)"
DELAY_SECONDS = 1.5
TIMEOUT = 30

_robots = {}
_last = [0.0]


class Blocked(Exception):
    """robots.txt or the site refused the request."""


def _allowed(url):
    parts = urllib.parse.urlsplit(url)
    base = "%s://%s" % (parts.scheme, parts.netloc)
    rp = _robots.get(base)
    if rp is None:
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(base + "/robots.txt", headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                rp.parse(r.read().decode("utf-8", "replace").splitlines())
        except urllib.error.HTTPError as e:
            # No robots.txt (404) means no restrictions; 401/403 means stay out.
            rp.parse([] if e.code >= 404 or e.code < 400 else ["User-agent: *", "Disallow: /"])
        except (urllib.error.URLError, OSError):
            rp.parse([])
        _robots[base] = rp
    return rp.can_fetch(USER_AGENT, url)


def get(url, retries=3):
    """Return the page body as text, or None for a 404."""
    if not _allowed(url):
        raise Blocked("robots.txt disallows " + url)
    for attempt in range(retries):
        wait = DELAY_SECONDS - (time.monotonic() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.monotonic()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html"})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                charset = r.headers.get_content_charset() or "utf-8"
                return r.read().decode(charset, "replace")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code in (401, 403, 406):
                raise Blocked("%s answered %s for %s" % (urllib.parse.urlsplit(url).netloc, e.code, url))
            if attempt == retries - 1:
                raise
        except (urllib.error.URLError, OSError):
            if attempt == retries - 1:
                raise
        time.sleep(5 * (attempt + 1))
    return None
