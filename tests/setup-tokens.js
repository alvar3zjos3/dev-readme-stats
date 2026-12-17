// Los tests nunca heredan credenciales de una máquina de desarrollo.
for (const name of Object.keys(process.env)) {
  if (/^PAT_\d+$/.test(name)) {
    delete process.env[name];
  }
}
process.env.PAT_1 = "fixture-a";
process.env.PAT_3 = "fixture-b";
process.env.PAT_4 = "fixture-b";
