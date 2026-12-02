/**
 * RSVP backend for ishaandjonathan.com (Google Apps Script web app).
 *
 * Setup (one time):
 *   1. Go to script.google.com > New project. Name it "Wedding RSVP".
 *   2. Replace everything in Code.gs with this file. Save.
 *   3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy, and approve the permissions.
 *   4. Copy the Web app URL (ends in /exec) and paste it into RSVP_ENDPOINT in src/site.html, then rebuild.
 *   After editing this script later: Deploy > Manage deployments > edit > Version: New version (keeps the same URL).
 *
 * What it does:
 *   lookup: finds a guest on the "Guest List Version" tab of the Website sheet (column B = name, column C = 1 or 2).
 *           Only a full-name match counts (first and last name), so the guest list can't be browsed from the site.
 *   rsvp:   appends one row per submission to the "RSVP Responses" tab of the Internal_Wedding Spreadsheet
 *           (the tab is created with headers on first use). A guest who sends again gets a new row; the latest row wins.
 */
var GUEST_SHEET_ID = '1DutyLZdGIwiYssmsuaHXIb_hxcLzAJ2MkwQBn2CwSlA';   // "Website" sheet
var GUEST_TAB = 'Guest List Version';
var RESPONSE_SHEET_ID = '1OOZpMfqQ-aw959ndk8Gk9Mqdd3e2VlBdL1mdJPZoXtU';  // Internal_Wedding Spreadsheet
var RESPONSE_TAB = 'RSVP Responses';
var HEADERS = ['Submitted', 'Guest', 'Guest list version', 'Site version',
  'Jewish: attending', 'Jewish: dietary', 'Jewish: dietary details', 'Jewish: shuttle',
  'Haldi: attending', 'Haldi: mehendi', 'Haldi: dietary', 'Haldi: dietary details',
  'Hindu: attending', 'Hindu: dietary', 'Hindu: dietary details', 'Hindu: shuttle'];

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function guests() {
  var rows = SpreadsheetApp.openById(GUEST_SHEET_ID).getSheetByName(GUEST_TAB).getRange('B2:C').getValues();
  return rows.filter(function (r) { return r[0] && (r[1] == 1 || r[1] == 2) && !/\+\s*1/.test(String(r[0])); })
             .map(function (r) { return {name: String(r[0]).trim().replace(/\s+/g, ' '), version: Number(r[1])}; });
}

function findGuest(typed) {
  var q = norm(typed); if (q.length < 3) return null;
  var qt = q.split(' '), list = guests();
  for (var i = 0; i < list.length; i++) { if (norm(list[i].name) === q) return list[i]; }   // exact full name
  if (qt.length >= 2) {                                                                    // first + last, ignoring middle names
    for (var j = 0; j < list.length; j++) {
      var t = norm(list[j].name).split(' ');
      if (t.length >= 2 && t[0] === qt[0] && t[t.length - 1] === qt[qt.length - 1]) return list[j];
    }
  }
  return null;
}

function clean(v) { v = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(v) ? "'" + v : v; }

function doPost(e) {
  var d; try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ok: false}); }
  if (d.website) return out({ok: true, guest: null});                     // honeypot: bots fill the hidden field
  if (d.action === 'lookup') {
    var g = findGuest(d.name);
    return out({ok: true, guest: g ? {name: g.name, version: g.version} : null});
  }
  if (d.action === 'rsvp') {
    var guest = findGuest(d.name); if (!guest) return out({ok: false});
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      var ss = SpreadsheetApp.openById(RESPONSE_SHEET_ID), sh = ss.getSheetByName(RESPONSE_TAB);
      if (!sh) { sh = ss.insertSheet(RESPONSE_TAB); sh.appendRow(HEADERS); sh.setFrozenRows(1); }
      sh.appendRow([new Date(), guest.name, guest.version, clean(d.site_version),
        clean(d.jewish_attending), clean(d.jewish_diet), clean(d.jewish_diet_detail), clean(d.jewish_shuttle),
        clean(d.haldi_attending), clean(d.haldi_mehendi), clean(d.haldi_diet), clean(d.haldi_diet_detail),
        clean(d.hindu_attending), clean(d.hindu_diet), clean(d.hindu_diet_detail), clean(d.hindu_shuttle)]);
    } finally { lock.releaseLock(); }
    return out({ok: true});
  }
  return out({ok: false});
}
