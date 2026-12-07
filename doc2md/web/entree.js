import MsgReader from "@kenjiuno/msgreader";
import PostalMime from "postal-mime";
import TurndownService from "turndown";
import { decompressRTF } from "@kenjiuno/decompressrtf";
import { deEncapsulateSync } from "rtf-stream-parser";
import * as iconv from "iconv-lite";
window.MsgReader = MsgReader.default || MsgReader;
window.PostalMime = PostalMime.default || PostalMime;
window.TurndownService = TurndownService;
// Corps RTF compressé d'un .msg Outlook -> { mode: "html" | "text", text }
window.rtfVersHtml = (compresse) => {
  const rtf = Buffer.from(decompressRTF(Array.from(compresse)));
  return deEncapsulateSync(rtf, { decode: iconv.decode, mode: "either" });
};
