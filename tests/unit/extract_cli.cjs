// node extract_cli.cjs <file> <name...> → يطبع الدوال المقتطعة من app.js
process.stdout.write(require("./extract.cjs")(process.argv[2], process.argv.slice(3)));
