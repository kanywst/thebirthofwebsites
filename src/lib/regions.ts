// Which country tags belong to which region chip. The tags are the Japanese
// country names stored in each card's `type` (see info.json). No Vite-only
// imports here: scripts/build-og.mjs loads this file under Node.

export const REGIONS = {
  northAmerica: ["アメリカ", "カナダ"],
  latinAmerica: ["ブラジル", "アルゼンチン", "コロンビア"],
  europe: [
    "イギリス",
    "フランス",
    "ドイツ",
    "フィンランド",
    "ロシア",
    "アイルランド",
    "スウェーデン",
    "ハンガリー",
    "オランダ",
    "エストニア",
    "ウクライナ",
    "スイス",
    "ノルウェー",
    "デンマーク",
  ],
  middleEast: ["イスラエル", "アラブ首長国連邦", "トルコ"],
  africa: ["ケニア", "ナイジェリア", "エジプト", "南アフリカ"],
  eastAsia: ["日本", "中国", "韓国", "台湾", "香港", "北朝鮮"],
  southAsia: [
    "インド",
    "シンガポール",
    "インドネシア",
    "フィリピン",
    "ベトナム",
    "マレーシア",
    "パキスタン",
    "バングラデシュ",
    "カザフスタン",
  ],
  oceania: ["オーストラリア", "ニュージーランド"],
  borderless: ["Multi-national"],
} as const satisfies Record<string, readonly string[]>

export type Region = keyof typeof REGIONS
export type Country = (typeof REGIONS)[Region][number]

export const REGION_KEYS = Object.keys(REGIONS) as Region[]
export const COUNTRIES: readonly Country[] = REGION_KEYS.flatMap((r) => [...REGIONS[r]])

/** The country tag of a card, e.g. "日本". */
export function countryOf(item: { readonly type: readonly string[] }): Country | undefined {
  return COUNTRIES.find((c) => item.type.includes(c))
}
