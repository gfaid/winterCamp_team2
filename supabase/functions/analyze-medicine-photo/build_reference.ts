// reference.md를 서버가 읽는 reference.ts로 바꾼다. 서버 함수는 .md 파일을 직접 싣지 못한다.
// 저장소 맨 위에서: npx deno run -RW supabase/functions/analyze-medicine-photo/build_reference.ts
const at = (name: string) => new URL(name, import.meta.url);
const text = await Deno.readTextFile(at("./reference.md"));
const lines = text.trimEnd().split("\n").map((line) => `  ${JSON.stringify(line)},`);
await Deno.writeTextFile(
  at("./reference.ts"),
  `// deno-fmt-ignore-file\n// reference.md에서 만든 파일. 직접 고치지 않는다.\nexport const REFERENCE = [\n${
    lines.join("\n")
  }\n].join("\\n");\n`,
);
