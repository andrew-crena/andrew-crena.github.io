/* A melody that lives inside a link, so an NFC tag can carry the music itself.

   Link:  https://andrew-crena.github.io/nfc/#b=100&w=t&n=NOTES[&v=NOTES][&t=Title][&l=https://...]
     b  tempo, quarter notes per minute (default 100)
     w  sound: s sine, t triangle, q square, w saw (default t)
     n  the melody; v an optional second voice played at the same time
     t  optional title; l optional link to the full recording
   Each note is two characters (12 bits): 7 bits of MIDI pitch (0 = rest) and
   5 bits of length in sixteenth notes, 1 to 32. Everything after # stays in the
   phone; it is never sent to the website.

   Shared by index.html (the player), make.html (the maker) and the tests. */
(function (root) {
  'use strict';
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var NAMES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

  function encodeNotes(notes) {               // [{p, d}] -> "xxyy..."
    var s = '';
    for (var i = 0; i < notes.length; i++) {
      var v = (notes[i].p << 5) | (notes[i].d - 1);
      s += A[v >> 6] + A[v & 63];
    }
    return s;
  }
  function decodeNotes(s) {
    var out = [];
    for (var i = 0; i + 1 < s.length; i += 2) {
      var hi = A.indexOf(s[i]), lo = A.indexOf(s[i + 1]);
      if (hi < 0 || lo < 0) continue;
      var v = (hi << 6) | lo;
      out.push({ p: v >> 5, d: (v & 31) + 1 });
    }
    return out;
  }

  /* Text notation for the maker: notes separated by spaces or commas.
     C4  F#5  Bb3  r (rest).  Length after a slash, in sixteenths: E4/8 is a
     half note; no slash means a quarter (4). A trailing dot adds half again. */
  function parseText(text) {
    var notes = [], bad = [];
    String(text).split(/[\s,]+/).filter(Boolean).forEach(function (tok) {
      var m = /^(r|[a-g])([#b]?)(-?\d)?(?:\/(\d{1,2}))?(\.?)$/i.exec(tok);
      if (!m) { bad.push(tok); return; }
      var d = m[4] ? +m[4] : 4;
      if (m[5]) d = Math.round(d * 1.5);
      d = Math.max(1, Math.min(32, d));
      if (m[1].toLowerCase() === 'r') { notes.push({ p: 0, d: d }); return; }
      var oct = m[3] === undefined ? 4 : +m[3];
      var p = 12 * (oct + 1) + NAMES[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
      if (p < 1 || p > 127) { bad.push(tok); return; }
      notes.push({ p: p, d: d });
    });
    return { notes: notes, bad: bad };
  }
  function toText(notes) {
    var N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    return notes.map(function (n) {
      var name = n.p === 0 ? 'r' : N[n.p % 12] + (Math.floor(n.p / 12) - 1);
      return n.d === 4 ? name : name + '/' + n.d;
    }).join(' ');
  }

  /* RTTTL, the old Nokia ringtone format:  Name:d=4,o=5,b=100:8e6,8d6,4c#6.,p
     Thousands of tunes exist in it, so it is the quickest way to fill a tag. */
  function parseRTTTL(src) {
    var parts = String(src).trim().split(':');
    if (parts.length < 3) throw new Error('RTTTL needs three parts: name:settings:notes');
    var def = { d: 4, o: 6, b: 63 };
    parts[1].split(',').forEach(function (kv) {
      var m = /^\s*([dob])\s*=\s*(\d+)\s*$/i.exec(kv);
      if (m) def[m[1].toLowerCase()] = +m[2];
    });
    var notes = [];
    parts.slice(2).join(':').split(',').forEach(function (tok) {
      var m = /^\s*(\d{0,2})\s*(p|[a-g])(#?)(\.?)(\d?)(\.?)\s*$/i.exec(tok);
      if (!m) return;
      var den = m[1] ? +m[1] : def.d;                 // 1, 2, 4, 8, 16, 32
      var d = 16 / den;                                // sixteenths
      if (m[4] || m[6]) d *= 1.5;
      d = Math.max(1, Math.min(32, Math.round(d)));
      if (m[2].toLowerCase() === 'p') { notes.push({ p: 0, d: d }); return; }
      var oct = m[5] ? +m[5] : def.o;
      var p = 12 * (oct + 1) + NAMES[m[2].toLowerCase()] + (m[3] ? 1 : 0);
      if (p >= 1 && p <= 127) notes.push({ p: p, d: d });
    });
    return { title: parts[0].trim(), bpm: def.b, notes: notes };
  }

  function buildLink(base, t) {
    var q = 'b=' + Math.round(t.bpm || 100) + '&w=' + (t.wave || 't') + '&n=' + encodeNotes(t.notes || []);
    if (t.voice2 && t.voice2.length) q += '&v=' + encodeNotes(t.voice2);
    if (t.title) q += '&t=' + encodeURIComponent(t.title);
    if (t.link) q += '&l=' + encodeURIComponent(t.link);
    return base + '#' + q;
  }
  function readLink(hash) {
    var h = String(hash || '').replace(/^#/, ''), o = {};
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i < 1) return;
      try { o[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { o[kv.slice(0, i)] = kv.slice(i + 1); }
    });
    var link = /^https:\/\//i.test(o.l || '') ? o.l : '';
    return {
      bpm: Math.max(20, Math.min(400, +o.b || 100)),
      wave: { s: 'sine', t: 'triangle', q: 'square', w: 'sawtooth' }[o.w] || 'triangle',
      notes: decodeNotes(o.n || ''),
      voice2: decodeNotes(o.v || ''),
      title: (o.t || '').slice(0, 80),
      link: link,
    };
  }

  /* Bytes a URL takes on a tag, written as one NDEF URI record, the way
     NFC Tools and similar apps write it: TLV, record header, the URI with
     "https://" shortened to one prefix byte, and the end marker. */
  function tagBytes(url) {
    var prefixes = ['https://www.', 'http://www.', 'https://', 'http://'];
    var uri = url;
    for (var i = 0; i < prefixes.length; i++) if (uri.indexOf(prefixes[i]) === 0) { uri = uri.slice(prefixes[i].length); break; }
    var payload = 1 + new TextEncoder().encode(uri).length;
    var record = 1 + 1 + (payload <= 255 ? 1 : 4) + 1 + payload;
    return 1 + (record < 255 ? 1 : 3) + record + 1;
  }
  var TAGS = [{ name: 'NTAG213', bytes: 144 }, { name: 'NTAG215', bytes: 504 }, { name: 'NTAG216', bytes: 888 }];

  function seconds(notes, bpm) {
    var six = 0; for (var i = 0; i < notes.length; i++) six += notes[i].d;
    return six * 15 / bpm;
  }

  /* Schedule a tune on an AudioContext (live or offline). Returns its length in s. */
  function schedule(ctx, t, start, dest) {
    var out = dest || ctx.destination;
    var step = 15 / t.bpm, total = 0;
    [t.notes, t.voice2].forEach(function (voice, vi) {
      if (!voice || !voice.length) return;
      var time = start, level = vi === 0 ? 0.22 : 0.15;
      voice.forEach(function (n) {
        var len = n.d * step;
        if (n.p > 0) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = t.wave;
          o.frequency.value = 440 * Math.pow(2, (n.p - 69) / 12);
          var end = time + len * 0.92;                       // small gap between notes
          g.gain.setValueAtTime(0, time);
          g.gain.linearRampToValueAtTime(level, time + 0.01);
          g.gain.setValueAtTime(level, Math.max(time + 0.01, end - 0.04));
          g.gain.linearRampToValueAtTime(0, end);
          o.connect(g); g.connect(out);
          o.start(time); o.stop(end + 0.01);
        }
        time += len;
      });
      total = Math.max(total, time - start);
    });
    return total;
  }

  root.NfcTune = { encodeNotes: encodeNotes, decodeNotes: decodeNotes, parseText: parseText, toText: toText,
    parseRTTTL: parseRTTTL, buildLink: buildLink, readLink: readLink, tagBytes: tagBytes, TAGS: TAGS,
    seconds: seconds, schedule: schedule };
})(typeof globalThis !== 'undefined' ? globalThis : this);
