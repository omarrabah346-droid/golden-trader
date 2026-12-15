// يقتطع من app.js (IIFE واحدة) الدوال المطلوبة مع كل اللي تعتمد عليه، بدون تعديل حرف
const espree = require("espree"), es = require("eslint-scope"), fs = require("fs");
module.exports = function extract(file, roots, exclude = []) {
  const skip = new Set(exclude);
  const src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const ast = espree.parse(src, { ecmaVersion: "latest", range: true }), sm = es.analyze(ast, { ecmaVersion: 2022 });
  const iife = ast.body[0].expression.callee, top = sm.acquire(iife), body = iife.body.body;
  const decl = n => n.type === "FunctionDeclaration" ? [n.id.name] : n.type === "VariableDeclaration" ? n.declarations.map(d => d.id.name) : [];
  const byName = {}; body.forEach(n => decl(n).forEach(x => byName[x] = n));
  const need = new Set(), q = [...roots];
  while (q.length) { const nm = q.pop(); if (need.has(nm) || !byName[nm] || skip.has(nm)) continue; need.add(nm); const n = byName[nm];
    for (const sc of sm.scopes) for (const r of sc.references) { const id = r.identifier; if (id.range[0] >= n.range[0] && id.range[1] <= n.range[1] && r.resolved && r.resolved.scope === top) q.push(id.name); } }
  return [...new Set([...need].map(x => byName[x]))].sort((a, b) => a.range[0] - b.range[0]).map(n => src.slice(n.range[0], n.range[1])).join("\n");
};
