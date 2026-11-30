import { type BundledLanguage, bundledLanguages } from "shiki/langs";

export function languageOf(name: string) {
  const id = name.toLowerCase();
  return Object.hasOwn(bundledLanguages, id) ? (id as BundledLanguage) : undefined;
}
