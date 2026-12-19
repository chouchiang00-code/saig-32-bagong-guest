// One gate on the guest device, with the same checks on desk replies server-side.
// A conservative pattern filter is supplementary. Guest prose never has a transport.
export function looksSensitive(value) {
  const src = String(value).normalize('NFKC').toUpperCase()
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu,'')
    .replace(/[〇零一二三四五六七八九壹贰叁肆伍陆柒捌玖]/g, '0');
  const dated = src.replace(/(?<![\p{N}A-Z])(?:19|20)\d\d[./-](?:0?[1-9]|1[0-2])[./-](?:0?[1-9]|[12]\d|3[01])(?![\p{N}A-Z])/gu,'日期');
  const tight = dated.replace(/[^\p{L}\p{N}]/gu, '');
  const compact = dated.replace(/[\s·.,，、\-—_:/｜|\\]/g, '');
  if (/\p{N}{7,}/u.test(tight) || /[A-Z]{1,3}\p{N}{5,}/u.test(tight)) return true;
  if (/(护照|证件|身份证|通行证|居住证|执照|回乡证|ID\s*(CARD|NO|NUMBER)|PASSPORT|IDENTITY|LICEN[CS]E|TRAVEL\s+DOCUMENT)[^\r\n]{0,18}\p{N}/u.test(src)) return true;
  if (/(^|[^A-Z0-9])(?=[A-Z0-9]{8,13}([^A-Z0-9]|$))(?=(?:[A-Z]*[0-9]){3})[A-Z0-9]+/u.test(src)) return true;
  return /[A-Z]<[A-Z]{3}|[A-Z][A-Z0-9]{6,}<{2,}|[A-Z]{1,3}[0-9]{3,}[A-Z][0-9]{2,}/u.test(compact);
}
export function protectField(el, warn) {
  const clear = () => { el.value=''; warn(); };
  for (const type of ['paste','drop']) el.addEventListener(type, e => {
    const text=(e.clipboardData||e.dataTransfer)?.getData('text/plain')||'';
    if(looksSensitive(text) || looksSensitive(el.value.slice(0,el.selectionStart)+text+el.value.slice(el.selectionEnd))) {
      e.preventDefault();clear();
    }
  });
  el.addEventListener('input', e=>{ if(!e.isComposing && looksSensitive(el.value)) clear(); });
  el.addEventListener('compositionend', ()=>{if(looksSensitive(el.value))clear()});
}
