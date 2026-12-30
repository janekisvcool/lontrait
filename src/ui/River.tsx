/** Wydra na rzece. Kolory pochodzą ze zmiennych w index.css. */
export function River({ className = '' }: { className?: string }) {
  const wave = (y: number, h: number) => `M-1280 ${y}${Array.from({ length: 28 }, () => `q30 ${-h} 60 0t60 0`).join('')}V400H-1280z`
  // Wydra jest zawsze w całości widoczna, a tło wychodzi poza kadr na szerokich ekranach.
  return (
    <div aria-hidden="true" className={`overflow-hidden bg-[var(--sky)] ${className}`}>
    <svg viewBox="128 0 460 300" preserveAspectRatio="xMidYMax meet" overflow="visible" className="size-full">
      <circle cx="590" cy="112" r="52" fill="var(--sun)" />
      {[-1600, -800, 0, 800, 1600].map((x) => <path key={x} transform={`translate(${x})`} d="M0 178C90 120 170 126 250 164c70-52 150-60 236-10 80-46 200-44 315 24v140H0z" fill="var(--far)" />)}
      <g className="drift"><path d={wave(192, 9)} fill="var(--water)" opacity=".55" /></g>
      <g className="bob">
        {/* ogon i brzuch: wydra leży na plecach */}
        <path d="M512 214c44-4 78-22 104-46 8-7 18 0 12 10-22 38-62 62-112 66z" fill="var(--fur-dark)" />
        <path d="M288 222c14-34 70-50 128-48 62 2 108 20 116 44 4 26-52 44-124 44s-126-14-120-40z" fill="var(--fur)" />
        <path d="M322 212c22-20 58-28 98-26 42 2 74 12 82 26-14 16-50 24-92 24s-76-8-88-24z" fill="var(--cream)" />
        <path d="M470 186c8-18 26-24 38-16 8 6 4 18-8 26zM496 196c14-14 32-14 40-4 6 10-4 20-20 22z" fill="var(--fur-dark)" />
        {/* książka w łapkach */}
        <path d="M372 176l34-34 34 10-32 36z" fill="var(--main)" /><path d="M376 172l31-30 31 9-30 31z" fill="var(--paper)" /><path d="M407 142l-1 40" stroke="var(--main)" strokeWidth="3" />
        <path d="M356 200c-4-14 6-26 20-28 10 0 12 10 4 16zM424 200c10-4 20-14 16-26-6-8-16-4-18 6z" fill="var(--fur-dark)" />
        {/* głowa */}
        <circle cx="236" cy="150" r="13" fill="var(--fur-dark)" /><circle cx="300" cy="140" r="13" fill="var(--fur-dark)" />
        <path d="M268 132c-36 2-54 28-50 56 4 30 28 46 58 44 32-2 54-24 50-54-4-30-26-48-58-46z" fill="var(--fur)" />
        <path d="M274 178c-22 2-36 14-34 30 2 14 18 24 38 22 20-2 34-14 32-28-2-16-16-26-36-24z" fill="var(--cream)" />
        <circle cx="250" cy="172" r="5.500" fill="var(--night)" /><circle cx="295" cy="168" r="5.500" fill="var(--night)" />
        <path d="M273 194c-7 1-13-3-13-8s5-7 12-8 13 1 14 6-5 9-13 10zM274 195l1 7c-3 6-11 6-14 1m14-1c4 5 11 4 13-1" fill="var(--night)" stroke="var(--night)" strokeWidth="1.500" strokeLinecap="round" />
        <path d="M246 201l-26 3m27 5l-24 9m80-22l26-3m-25 11l25 4" stroke="var(--fur-dark)" strokeWidth="2" strokeLinecap="round" />
      </g>
      <path d={wave(236, 10)} fill="var(--water)" />
      <g className="drift"><path d={wave(266, 9)} fill="var(--deep)" /></g>
    </svg>
    </div>
  )
}
