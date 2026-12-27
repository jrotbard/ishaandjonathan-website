/**
 * Copy of the LIVE form receiver for ishaandjonathan.com (Google Apps Script project
 * "Isha & Jonathan contact form endpoint", id 1MwWODBDuHLV6IogFYhcjPHyZeEtF2p7Ami1q3DxGmwlCt4QROzkKUgfD).
 * One web app serves both forms: a submission with form = 'rsvp' goes to the "RSVP Responses" tab, anything else
 * to "Contact Form Responses", both in the Internal_Wedding Spreadsheet. A guest who sends again gets a new row; the latest wins.
 * To change it: edit in script.google.com, save, then Deploy > Manage deployments > edit > New version (keeps the same URL).
 */
var SHEET_ID = '1OOZpMfqQ-aw959ndk8Gk9Mqdd3e2VlBdL1mdJPZoXtU';
var TAB = 'Contact Form Responses';
var FIELDS = ['name', 'plusone', 'street', 'city', 'state', 'zip', 'phone', 'plusone_phone', 'email', 'plusone_email', 'version'];
var MAX_LEN = 200;      // per field
var MAX_ROWS = 5000;    // stop accepting rows past this, so a bot cannot fill the sheet
var RSVP_TAB = 'RSVP Responses';
var RSVP_FIELDS = ['name', 'site_version', 'jewish_attending', 'jewish_shuttle', 'haldi_attending', 'haldi_mehendi', 'hindu_attending', 'hindu_shuttle'];
function fieldsFor_(p) { return p.form === 'rsvp' ? RSVP_FIELDS : FIELDS; }
function tabFor_(p) { return p.form === 'rsvp' ? RSVP_TAB : TAB; }

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents);
    if (p.website) return reply_({ ok: true });                 // hidden honeypot field: only bots fill it
    var values = fieldsFor_(p).map(function (k) { return String(p[k] == null ? '' : p[k]).replace(/\s+/g, ' ').trim().slice(0, MAX_LEN); });
    if (!values[0]) return reply_({ ok: false, error: 'name required' });

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(tabFor_(p));
      var row = sheet.getLastRow() + 1;
      if (row > MAX_ROWS) return reply_({ ok: false, error: 'full' });
      if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
      var stamp = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd HH:mm:ss');
      var out = [stamp].concat(values);
      var range = sheet.getRange(row, 1, 1, out.length);
      range.setNumberFormat('@');                                // plain text: nothing typed by a guest can run as a formula
      range.setValues([out]);
    } finally {
      lock.releaseLock();
    }
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false, error: 'server' });
  }
}

function doGet() { return reply_({ ok: true, service: 'contact form' }); }

function reply_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
