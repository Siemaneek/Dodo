// Baza D1 na potrzeby testów: to samo API, pod spodem SQLite z Node (w pamięci).
import { DatabaseSync } from 'node:sqlite';

export function D1(schema = '') {
	const db = new DatabaseSync(':memory:');
	const statement = (sql, args = []) => {
		const run = () => {
			const s = db.prepare(sql);
			let p = args.map(v => v === undefined ? null : v);
			// ?1, ?2… — SQLite w Node chce tylko tych, które naprawdę występują w zapytaniu
			if (/\?\d/.test(sql)) { const used = new Set([...sql.matchAll(/\?(\d+)/g)].map(m => +m[1])); p = p.filter((_, i) => used.has(i + 1)); }
			if (/^\s*(select|with)|returning/i.test(sql)) return { results: s.all(...p), meta: { changes: 1 } };
			return { results: [], meta: { changes: Number(s.run(...p).changes) } };
		};
		return { bind: (...a) => statement(sql, a), run: async () => run(), all: async () => run(), first: async () => run().results[0] ?? null, _run: run };
	};
	if (schema) db.exec(schema);
	return { prepare: sql => statement(sql), batch: async list => list.map(s => s._run()), exec: sql => db.exec(sql) };
}
