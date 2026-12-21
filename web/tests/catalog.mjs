// Source: Open Pet Food Facts contributors. Derived feature data under ODbL 1.0.
import { parse } from 'csv-parse/sync'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const source = 'https://static.openpetfoodfacts.org/data/en.openpetfoodfacts.org.products.csv.gz'
const archive = process.argv[2]
  ? readFileSync(process.argv[2])
  : Buffer.from(await (await fetch(source)).arrayBuffer())
const rows = parse(gunzipSync(archive), {
  columns: true,
  delimiter: '\t',
  quote: false,
  relax_column_count: true,
})
const products = []
const seen = new Set()
for (const row of rows) {
  const tags = row.categories_en?.replace(/dog and cat food/gi, '') || ''
  const cat = /\bcat\b/i.test(tags),
    dog = /\bdog\b/i.test(tags)
  if (
    cat === dog ||
    !row.product_name ||
    !row.ingredients_text ||
    !/^\d+$/.test(row.code) ||
    seen.has(row.code)
  )
    continue
  const terms = [
    ...new Set(
      row.ingredients_text
        .toLowerCase()
        .match(
          /\b(?:chicken|salmon|turkey|beef|rice|poultry|fish|duck|lamb|tuna|wheat|pork|peas|potato|corn|maize|water|eggs?|poulet|saumon|riz|huhn|reis|lachs|pollo|arroz)\b/g,
        ) || [],
    ),
  ]
  if (!terms.length) continue
  seen.add(row.code)
  products.push({ code: row.code, species: cat ? 'Cat' : 'Dog', terms })
}
if (products.length < 200) throw Error('Insufficient label records')
console.log(products.length, 'label records')
writeFileSync(
  new URL('../public/label-features.json', import.meta.url),
  JSON.stringify(
    {
      source,
      credit: 'Open Pet Food Facts contributors',
      license: 'https://opendatacommons.org/licenses/odbl/1-0/',
      sourceSHA256: createHash('sha256').update(archive).digest('hex'),
      products,
    },
    null,
    2,
  ) + '\n',
)
