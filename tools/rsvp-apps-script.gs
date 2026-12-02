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
 * Each RSVP from the site becomes one row in the "RSVP Responses" tab of the Internal_Wedding Spreadsheet
 * (the tab is created with headers on first use). A guest who sends again gets a new row; the latest row wins.
 * "Site version" says which form they used: "Both days" (all three celebrations) or "July 10 only".
 */
var RESPONSE_SHEET_ID = '1OOZpMfqQ-aw959ndk8Gk9Mqdd3e2VlBdL1mdJPZoXtU';  // Internal_Wedding Spreadsheet
var RESPONSE_TAB = 'RSVP Responses';
var HEADERS = ['Submitted', 'Name', 'Site version',
  'Jewish: attending', 'Jewish: dietary', 'Jewish: dietary details', 'Jewish: shuttle',
  'Haldi: attending', 'Haldi: mehendi', 'Haldi: dietary', 'Haldi: dietary details',
  'Hindu: attending', 'Hindu: dietary', 'Hindu: dietary details', 'Hindu: shuttle'];

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// keeps answers as plain text: a leading = + - @ would otherwise be read as a spreadsheet formula
function clean(v) { v = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(v) ? "'" + v : v; }

function doPost(e) {
  var d; try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ok: false}); }
  if (d.website) return out({ok: true});                // honeypot: bots fill the hidden field
  if (!d.name || String(d.name).trim().length < 2) return out({ok: false});
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(RESPONSE_SHEET_ID), sh = ss.getSheetByName(RESPONSE_TAB);
    if (!sh) { sh = ss.insertSheet(RESPONSE_TAB); sh.appendRow(HEADERS); sh.setFrozenRows(1); }
    sh.appendRow([new Date(), clean(d.name), clean(d.site_version),
      clean(d.jewish_attending), clean(d.jewish_diet), clean(d.jewish_diet_detail), clean(d.jewish_shuttle),
      clean(d.haldi_attending), clean(d.haldi_mehendi), clean(d.haldi_diet), clean(d.haldi_diet_detail),
      clean(d.hindu_attending), clean(d.hindu_diet), clean(d.hindu_diet_detail), clean(d.hindu_shuttle)]);
  } finally { lock.releaseLock(); }
  return out({ok: true});
}
