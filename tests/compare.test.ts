import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, normalizePersian } from '../src/compare.ts';
const page = (...lines: string[]) => [{ page: 1, lines }];
test('maps both digit sets and Arabic kaf and yeh', () => assert.equal(normalizePersian('كد‌پيگيري ‎۰٣'), 'کد پیگیری 03'));
test('matches exact phrase', () => assert.deepEqual(compare(page('یک درخواست جدید'), 'درخواست جدید', false), {status:'exact',pages:[1]}));
test('does not drop a leading zero or match inside another token', () => {
  for (const id of ['218','0218','REF-00218','000218','002180','۲۱۸']) {
    assert.equal(compare(page('00218'), id, true).status, 'missing');
  }
  assert.equal(compare(page('(۰۰۲۱۸)'), '00218', true).status, 'normalized');
  assert.equal(compare(page('REF-00218'), '00218', true).status, 'missing');
});
test('does not join lines or pages', () => {
  assert.equal(compare(page('کد', 'پیگیری'), 'کد پیگیری', false).status, 'missing');
  assert.equal(compare([{page:1,lines:['کد']},{page:2,lines:['پیگیری']}], 'کد پیگیری', false).status, 'missing');
});
test('reports no text distinct from missing', () => assert.equal(compare(page(' ', '‎'), '00218', true).status, 'no-text'));
test('prefers exact matches and reports one-indexed page numbers', () =>
  assert.deepEqual(compare([{page:1,lines:['كد']},{page:2,lines:['کد']}], 'کد', false), {status:'exact',pages:[2]}));
