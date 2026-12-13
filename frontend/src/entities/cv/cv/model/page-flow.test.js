import { describe, expect, it } from 'vitest'
import { buildPages, choosePageBreaks, describeCut } from './page-flow'

const bullets = (count) => ({ format: 'rich_text_v1', content: Array.from({ length: count }, (_, index) => ({ type: 'bullet', text: `Ý ${index + 1} dài vừa đủ` })) })
const experience = {
  instance_id: 'experience_1', section_key: 'experience', title: 'Kinh nghiệm',
  items: [1, 2].map((number) => ({ item_id: `item_${number}`, role: `Vai trò ${number}`, description: bullets(3) })),
}

describe('page flow', () => {
  it('fills a page up to the last line that fits instead of moving the whole item', () => {
    const candidates = [
      { y: 100, end: 98, at: { s: 0, i: 1, o: 0 } },
      { y: 130, end: 130, at: { s: 0, i: 1, o: 5 } },
      { y: 160, end: 160, at: { s: 0, i: 1, o: 20 } },
      { y: 190, end: 190, at: { s: 0, i: 1, o: 35 } },
    ]
    expect(choosePageBreaks(candidates, 220, () => 170).map((candidate) => candidate.at.o)).toEqual([20])
    expect(choosePageBreaks(candidates, 220, (page) => (page ? 170 : 120)).map((candidate) => candidate.at.o)).toEqual([0])
    expect(choosePageBreaks(candidates, 160, () => 170)).toEqual([])
  })

  it('splits an item across pages without repeating the heading or the item head', () => {
    const projection = { regions: [{ id: 'main', row: 0, sections: [experience] }] }
    const pages = buildPages(projection, { main: [describeCut(projection.regions[0], { s: 0, i: 1, o: 13 })] })

    expect(pages).toHaveLength(2)
    const [first, second] = pages.map((page) => page.regions[0].sections[0])
    expect(first.continued).toBeUndefined()
    expect(first.items.map((item) => item.item_id)).toEqual(['item_1', 'item_2'])
    expect(first.slices).toEqual({ item_2: { start: 0, end: 13 } })
    expect(second).toMatchObject({ continued: true, slices: { item_2: { start: 13, end: null } } })
    expect(second.items.map((item) => item.item_id)).toEqual(['item_2'])
  })

  it('keeps a held cut on the same text when the user types before it', () => {
    const projection = { regions: [{ id: 'main', row: 0, sections: [experience] }] }
    const cut = describeCut(projection.regions[0], { s: 0, i: 1, o: 13 })
    const edited = structuredClone(experience)
    edited.items[1].description.content[0].text = 'Mở đầu Ý 1 dài vừa đủ'
    const pages = buildPages({ regions: [{ id: 'main', row: 0, sections: [edited] }] }, { main: [cut] })

    expect(pages[1].regions[0].sections[0].slices.item_2.start).toBe(13 + 'Mở đầu '.length)
  })

  it('keeps the header row on page one only', () => {
    const header = { instance_id: 'name_1', section_key: 'nameplate', items: [] }
    const projection = { regions: [
      { id: 'header', row: 0, sections: [header] },
      { id: 'main', row: 1, sections: [experience, { ...experience, instance_id: 'education_1' }] },
    ] }
    const pages = buildPages(projection, { main: [{ s: 1, i: 0, o: 0 }] })

    expect(pages.map((page) => page.regions[0].sections.map((section) => section.instance_id))).toEqual([['name_1'], []])
    expect(pages.map((page) => page.regions[1].sections.map((section) => section.instance_id))).toEqual([['experience_1'], ['education_1']])
    expect(pages[1].regions[1].sections[0].continued).toBeUndefined()
  })
})
