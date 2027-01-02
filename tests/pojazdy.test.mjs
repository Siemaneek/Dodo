// Aktualizacja pliku moda w „Pojazdy i 3D”: nowe dane z moda, a obrót 3D i ustawienia z panelu zostają
import test from 'node:test';
import assert from 'node:assert/strict';
import { planUpdate, applyUpdate, pickIcon } from '../admin/js/vehicles.js';

const spin = { path: 'images/vehicles/spin/x/', angles: [0, 90, 180, 270] };
const V = (key, o = {}) => ({ key, brand: 'Ursus', name: key, power: 100, models: [], thumb: null, spin: null, configs: [], ...o });

test('ten sam pojazd: moc i ikona z nowego pliku, reszta z panelu', () => {
	const old = [V('a', { name: 'Moja nazwa', thumb: 'stara.webp', spin, hidden: true, spinLabel: 'Standard', configs: [{ key: 'c', name: 'C' }] })];
	const fresh = [V('a', { power: 150, thumb: 'nowa.webp' })];
	const [v] = applyUpdate(fresh, planUpdate(old, fresh));
	assert.deepEqual(v, { ...old[0], power: 150, thumb: 'nowa.webp' });
});
test('bez ikony w nowym pliku zostaje stara', () => {
	const old = [V('a', { thumb: 'stara.webp' })], fresh = [V('a')];
	assert.equal(applyUpdate(fresh, planUpdate(old, fresh))[0].thumb, 'stara.webp');
});
test('brakujący pojazd zostaje, chyba że wybrano usunięcie', () => {
	const old = [V('a'), V('b', { spin })], fresh = [V('a'), V('n')], plan = planUpdate(old, fresh);
	assert.deepEqual(applyUpdate(fresh, plan, ['keep']).map(v => v.key), ['a', 'n', 'b']);
	assert.deepEqual(applyUpdate(fresh, plan, ['drop']).map(v => v.key), ['a', 'n']);
});
test('zmiana nazwy w modzie: obrót 3D przechodzi na nową nazwę', () => {
	const old = [V('a', { spin })], fresh = [V('a2')];
	const out = applyUpdate(fresh, planUpdate(old, fresh), [0]);
	assert.equal(out.length, 1); assert.equal(out[0].name, 'a2'); assert.equal(out[0].spin, spin);
});
test('dwa stare wskazane na ten sam nowy: drugi nie ginie', () => {
	const old = [V('a', { spin }), V('b', { spin })], fresh = [V('n')];
	assert.deepEqual(applyUpdate(fresh, planUpdate(old, fresh), [0, 0]).map(v => v.key), ['n', 'b']);
});
test('powtórzone klucze: każdy zachowuje swój obrót', () => {
	const old = [V('p'), V('p', { spin })], fresh = [V('p'), V('p')];
	assert.deepEqual(applyUpdate(fresh, planUpdate(old, fresh)).map(v => !!v.spin), [false, true]);
});
test('własna ikona zostaje po aktualizacji pliku', () => {
	const old = [V('a', { thumb: 'moja.webp', ownIcon: true })], fresh = [V('a', { thumb: 'nowa.webp' })];
	const [v] = applyUpdate(fresh, planUpdate(old, fresh));
	assert.equal(v.thumb, 'moja.webp'); assert.equal(v.ownIcon, true);
});
test('ikona: dokładna ścieżka z XML przed kopią w innym folderze', () => {
	assert.equal(pickIcon(['bin:backup/store/store_a.dds', 'bin:store/store_a.png'], 'store/store_a.png'), 'bin:store/store_a.png');
	assert.equal(pickIcon(['bin:old/x/store_a.dds', 'bin:mod/store_a.dds'], '$moddir$store_a.png'), 'bin:mod/store_a.dds');
	assert.equal(pickIcon(['bin:store_a.png', 'bin:store_a.dds'], 'store_a.png'), 'bin:store_a.dds');
	assert.equal(pickIcon(['bin:inne.dds'], 'store_a.png'), null);
});
