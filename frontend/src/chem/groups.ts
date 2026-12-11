// Finds rings and common functional groups from the bond graph (for school chemistry).
import type { Atom, Bond } from './sdf'

export type Group = { name: string; atoms: number[]; info: string }

const INFO: Record<string, string> = {
  'Carboxylic acid': '–COOH. Makes the compound acidic: it can give away H⁺ (like ethanoic acid in vinegar).',
  'Ester': '–COO–. Formed when an acid reacts with an alcohol (esterification). Esters often smell sweet or fruity.',
  'Amide': '–CONH–. The same link that joins amino acids in proteins (peptide bond).',
  'Ketone': 'C=O between two carbons.',
  'Aldehyde': '–CHO. C=O at the end of a chain.',
  'Hydroxyl (alcohol)': '–OH on a carbon chain, as in ethanol.',
  'Phenol (–OH on a ring)': '–OH attached directly to a benzene ring; weakly acidic.',
  'Ether': 'C–O–C. An oxygen linking two carbon groups.',
  'Benzene ring': 'Six carbons in a flat ring with alternating single and double bonds (aromatic).',
  'Furan ring': 'A flat five-membered aromatic ring containing one oxygen.',
  'Long carbon chain': 'A chain of CH₂ groups: oily and water-repelling (hydrophobic).',
}

export function findRings(atoms: Atom[], bonds: Bond[], maxSize = 6): number[][] {
  const adj = atoms.map(() => [] as number[])
  for (const b of bonds) if (atoms[b.a].el !== 'H' && atoms[b.b].el !== 'H') { adj[b.a].push(b.b); adj[b.b].push(b.a) }
  const seen = new Set<string>(); const rings: number[][] = []
  for (const b of bonds) {
    if (atoms[b.a].el === 'H' || atoms[b.b].el === 'H') continue
    // shortest path b.b -> b.a without using the edge itself
    const prev = new Map<number, number>([[b.b, -1]]); const q = [b.b]
    while (q.length) {
      const u = q.shift()!
      if (u === b.a) break
      for (const w of adj[u]) {
        if ((u === b.b && w === b.a) || prev.has(w)) continue
        prev.set(w, u); q.push(w)
      }
    }
    if (!prev.has(b.a)) continue
    const path: number[] = []
    for (let u = b.a; u !== -1; u = prev.get(u)!) path.push(u)
    if (path.length > maxSize) continue
    const key = [...path].sort((x, y) => x - y).join(',')
    if (!seen.has(key)) { seen.add(key); rings.push(path) }
  }
  return rings
}

export function findGroups(atoms: Atom[], bonds: Bond[]): Group[] {
  const nb = atoms.map(() => [] as { j: number; o: number }[])
  for (const b of bonds) { nb[b.a].push({ j: b.b, o: b.order }); nb[b.b].push({ j: b.a, o: b.order }) }
  const el = (i: number) => atoms[i].el
  const groups: Group[] = []
  const add = (name: string, ids: number[]) => groups.push({ name, atoms: [...new Set(ids)], info: INFO[name] ?? '' })

  const rings = findRings(atoms, bonds)
  const ringAtoms = new Set<number>()
  const isDouble = (i: number, j: number) => nb[i].some(n => n.j === j && (n.o === 2 || n.o === 4))
  for (const r of rings) {
    const dbl = r.filter((a, k) => isDouble(a, r[(k + 1) % r.length])).length
    if (r.length === 6 && r.every(a => el(a) === 'C') && dbl >= 3) { add('Benzene ring', r); r.forEach(a => ringAtoms.add(a)) }
    else if (r.length === 5 && r.filter(a => el(a) === 'O').length === 1 && dbl >= 2) { add('Furan ring', r); r.forEach(a => ringAtoms.add(a)) }
  }

  const carbonylC = new Set<number>()
  atoms.forEach((a, i) => {
    if (a.el !== 'C') return
    const dO = nb[i].find(n => n.o === 2 && el(n.j) === 'O')
    if (!dO) return
    carbonylC.add(i)
    const others = nb[i].filter(n => n.j !== dO.j)
    const sO = others.find(n => n.o === 1 && el(n.j) === 'O')
    const sN = others.find(n => el(n.j) === 'N')
    if (sO) {
      const oH = nb[sO.j].find(n => el(n.j) === 'H')
      const oC = nb[sO.j].find(n => n.j !== i && el(n.j) === 'C')
      if (oH) add('Carboxylic acid', [i, dO.j, sO.j, oH.j])
      else if (oC) add('Ester', [i, dO.j, sO.j, oC.j])
    } else if (sN) add('Amide', [i, dO.j, sN.j, ...nb[sN.j].filter(n => el(n.j) === 'H').map(n => n.j)])
    else if (others.some(n => el(n.j) === 'H')) add('Aldehyde', [i, dO.j])
    else add('Ketone', [i, dO.j])
  })

  atoms.forEach((a, i) => {
    if (a.el !== 'O' || nb[i].some(n => n.o === 2)) return
    const cs = nb[i].filter(n => el(n.j) === 'C').map(n => n.j)
    const hs = nb[i].filter(n => el(n.j) === 'H').map(n => n.j)
    if (cs.some(c => carbonylC.has(c))) return // part of an acid or ester
    if (cs.length === 1 && hs.length === 1) add(ringAtoms.has(cs[0]) ? 'Phenol (–OH on a ring)' : 'Hydroxyl (alcohol)', [i, cs[0], hs[0]])
    else if (cs.length === 2 && !ringAtoms.has(i)) add('Ether', [cs[0], i, cs[1]])
  })

  // longest run of sp3 CH2/CH3 carbons
  const sp3 = (i: number) => el(i) === 'C' && !ringAtoms.has(i) && !carbonylC.has(i) && nb[i].filter(n => el(n.j) === 'H').length >= 2
  let best: number[] = []
  atoms.forEach((_, s) => {
    if (!sp3(s)) return
    const seen = new Set([s]); const chain = [s]; let cur = s
    for (;;) {
      const nxt = nb[cur].map(n => n.j).find(j => sp3(j) && !seen.has(j))
      if (nxt === undefined) break
      seen.add(nxt); chain.push(nxt); cur = nxt
    }
    if (chain.length > best.length) best = chain
  })
  if (best.length >= 6) add('Long carbon chain', best)
  return groups
}
