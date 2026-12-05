import { describe, it, expect } from 'vitest'
import { parseReceipt } from '../src/concierge/core/receipt'

describe('Reading a receipt', () => {
  it('keeps the place and the dishes, and drops money, times, cards and addresses', () => {
    const r = parseReceipt(`WILLOW & RYE
2214 Main Street
Dallas, TX 75201   (214) 555-0182
12/05/2026   7:42 PM   Server: Dana
Table 12   Guests 2
1 BRISKET PLATE        18.50
  + EXTRA PICKLES       1.00
2 x Sweet Tea           6.00
Peach Cobbler           8.00
Subtotal               33.50
Tax                     2.76
Tip                     7.00
TOTAL                  43.26
VISA ****4417   AUTH 0938
Thank you, come again`)
    expect(r.place).toBe('Willow & rye')
    expect(r.items).toEqual(['Brisket plate (extra pickles)', 'Sweet Tea', 'Peach Cobbler'])
    expect(JSON.stringify(r)).not.toMatch(/\d{2}\.\d{2}|4417|7:42|Dana|Main Street/)
  })
  it('copes with messy scans and repeats', () => {
    const r = parseReceipt(`THE RUSTY FORK\n====\nFish Tacos $14.00\nfish tacos $14.00\n**Lime Pie** 7.50\n|||\nAmount Due 35.50`)
    expect(r.items).toEqual(['Fish Tacos', 'Lime Pie'])
  })
  it('an empty or unreadable scan gives nothing, not junk', () => {
    expect(parseReceipt('').items).toEqual([])
    expect(parseReceipt('12.00\n3.50\n----').items).toEqual([])
  })
})
