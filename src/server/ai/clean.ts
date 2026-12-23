import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import { FACET_KEYS } from "@/domain/methodology/dimensions";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = `(?:gen-\\d+|${[...QUESTION_BANK.map((i) => i.id), ...FACET_KEYS].sort((a, b) => b.length - a.length).map(esc).join("|")})`;
const REFS = new RegExp(`\\s*[(\\[]\\s*${CODE}(?:\\s*(?:,|;|y|e)\\s*${CODE})*\\s*[)\\]]`, "g");

/**
 * La IA a veces cita entre paréntesis el código interno de una respuesta ("(op-relato)").
 * Se quita de todos los textos; los campos que son solo un código quedan intactos.
 */
export function stripRefs<T>(value: T): T {
  if (typeof value === "string") return value.replace(REFS, "") as T;
  if (Array.isArray(value)) return value.map(stripRefs) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stripRefs(v)])) as T;
  }
  return value;
}
