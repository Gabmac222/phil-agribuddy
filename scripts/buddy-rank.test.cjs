const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const test = require('node:test');
const {runInNewContext} = require('node:vm');

const window = {};
runInNewContext(readFileSync(require.resolve('../farmbook/buddy.js'), 'utf8'), {window});
const rank = (stars, showProgress) => window.AgriBuddy.rankMarkup(stars.map(stars => ({stars})), showProgress);

test('rank progression requires both the review count and the rating average', () => {
  assert.match(rank([]), /<strong>Seedling<\/strong>[\s\S]*No ratings yet/);
  assert.match(rank([5,5]), /<strong>Seedling<\/strong>/);
  assert.match(rank([5,4,2]), /<strong>Seedling<\/strong>/);
  assert.match(rank([5,4,3], true), /<strong>Community Grower<\/strong>[\s\S]*Harvest Leader requires 10 ratings/);
  assert.match(rank(Array(9).fill(5)), /<strong>Community Grower<\/strong>/);
  assert.match(rank([...Array(5).fill(5), ...Array(5).fill(4)], true),
    /<strong>Harvest Leader<\/strong>[\s\S]*4\.5 \/ 5 from 10 ratings[\s\S]*highest rank/);
});

test('a displayed average below a threshold stays below that threshold', () => {
  const stars = [...Array(99).fill(5), ...Array(101).fill(4)];
  assert.match(rank(stars), /<strong>Community Grower<\/strong>[\s\S]*4\.49 \/ 5 from 200 ratings/);
});
