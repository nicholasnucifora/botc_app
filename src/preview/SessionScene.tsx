import { useId, type ReactNode } from 'react';
import arches from './arches.webp';
import evening from './evening.webp';
import vespers from './vespers.webp';
import wick from './wick.webp';
import town from './town.webp';
import roost from './roost.webp';
import type { HomeDesign } from './homeDesign';
type Scene = HomeDesign['art'];

// Each plate is a horizontal strip from a print. Keep its original coordinates
// for the cut-outs, so they line up at every screen width and pixel density.
const plates = {
  Vespers: [vespers, 0, 384],
  Belfry: [arches, 512, 512],
  Rookery: [roost, 0, 627],
  Ember: [vespers, 768, 384],
  Hourglass: [wick, 0, 384],
  Vigil: [wick, 768, 384],
  Eclipse: [town, 627, 627],
} as const satisfies Record<Scene, readonly [string, number, number]>;

function Cutout({ outline, children }: { outline: string; children: ReactNode }) {
  // Compare can put two copies of this scene on the page.
  const id = useId();
  return (
    <>
      <defs>
        <clipPath id={id}>
          <path d={outline} />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + id + ')'}>{children}</g>
    </>
  );
}

function Bell({ ringing }: { ringing: boolean }) {
  const metal = useId();
  // The yoke and bearing stay on the beam. Only the bell turns about its pin.
  // In the original print the clapper is 12 degrees left of vertical.
  return (
    <g data-bell={ringing ? 'ringing' : 'still'} transform="translate(833 67)">
      <defs>
        <linearGradient id={metal}>
          <stop stopColor="#ffce79" />
          <stop offset=".32" stopColor="#be7538" />
          <stop offset=".6" stopColor="#673422" />
          <stop offset="1" stopColor="#351b20" />
        </linearGradient>
      </defs>
      {ringing && (
        <path
          fill="#ffcf83"
          d="M-236 119Q-246 269 -62 321Q-248 282 -236 119M-205 170Q-192 254 -101 286Q-198 259 -205 170"
        />
      )}
      <g transform={'rotate(' + (ringing ? 5 : -12) + ') translate(-833 -579)'}>
        <Cutout outline="M821 604L824 576Q831 568 839 578L839 601Q875 604 891 635Q911 655 907 696Q901 747 918 801C963 900 814 870 785 864L777 870L762 866L762 855C639 812 629 768 692 734Q733 713 760 650Q775 623 801 615Q805 605 821 604Z">
          <image href={evening} width="1024" height="1536" />
        </Cutout>
      </g>
      <g stroke="#1c1015" strokeWidth="3" fill={'url(#' + metal + ')'}>
        <path d="M-35 -14Q-33 -24 -23 -24Q-16 -24 -16 -17V4Q-16 12 -9 13H9Q16 12 16 4V-29Q16 -38 8 -32Q15 -41 22 -39Q28 -38 28 -30V4Q28 24 10 24H-10Q-28 24 -28 4V-14Q-28 -19 -35 -14Z" />
        <path d="M-28 -8H28V8H-28Z" />
        <circle r="12" />
        <circle r="4" fill="#ffca70" />
      </g>
    </g>
  );
}

function RookeryAtRest() {
  // A distant flock instead of a full-size bird. Keep the church spire in
  // front of the disk and feather the dusk sky into the original roofline.
  const id = useId();
  return (
    <g data-sky="roost">
      <defs>
        <linearGradient id={id + '-dusk'} x2="0" y2="1">
          <stop stopColor="#2e0c12" />
          <stop offset=".43" stopColor="#65171b" />
          <stop offset=".8" stopColor="#b93320" />
          <stop offset="1" stopColor="#fd6128" />
        </linearGradient>
        <linearGradient id={id + '-horizon'} x2="0" y2="1">
          <stop offset=".82" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </linearGradient>
        <linearGradient id={id + '-west'}>
          <stop offset=".25" stopColor="black" />
          <stop offset=".47" stopColor="white" />
        </linearGradient>
        <mask id={id + '-fade'}>
          <rect width="1254" height="495" fill={'url(#' + id + '-horizon)'} />
        </mask>
        <mask id={id + '-blend'}>
          <rect width="1254" height="495" fill={'url(#' + id + '-west)'} />
        </mask>
        <clipPath id={id + '-moon'}>
          <circle cx="946" cy="232" r="222" />
        </clipPath>
      </defs>
      <g mask={'url(#' + id + '-blend)'}>
        <g mask={'url(#' + id + '-fade)'}>
          <rect width="1254" height="495" fill={'url(#' + id + '-dusk)'} />
          <path
            fill="#e1532a"
            opacity=".53"
            d="M491 323Q550 310 583 311Q614 287 665 301L778 286Q732 310 678 307Q519 326 491 323M1061 251Q1137 243 1187 223L1229 225L1256 215V232Q1167 234 1061 251"
          />
        </g>
      </g>
      <g clipPath={'url(#' + id + '-moon)'}>
        <image
          href={town}
          transform="translate(946 232) scale(1.49) translate(-918 -852)"
          width="1254"
          height="1254"
        />
        <circle cx="946" cy="232" r="222" fill="#fabb57" opacity=".36" />
      </g>
      <Cutout outline="M875 484L889 432L894 403L892 402L895 390L899 402L897 404L901 433L907 484Z">
        <image href={roost} width="1254" height="1254" />
      </Cutout>
      <g fill="#250d17">
        {[
          [975, 181, 1],
          [884, 256, 0.7],
          [1054, 245, 0.63],
          [824, 203, 0.43],
          [934, 315, 0.42],
        ].map(([x, y, scale]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${scale})`}
            d="M-14 0Q-38 5-70-19L-49-14L-58-24Q-28-5-10-9L-19-16L-13-17Q-4-17 1-10Q23-6 40-40L38-25L55-42Q46-16 15 0L33 13L16 11L3 6Q-1 8-14 0"
          />
        ))}
      </g>
    </g>
  );
}

function Totality() {
  const corona = useId();
  // Preserve the colour and grain of the sun around the edge. Slightly
  // off-centre totality leaves a narrow crescent of brighter light.
  return (
    <g data-sky="totality" transform="translate(918 225)">
      <defs>
        <radialGradient id={corona}>
          <stop stopColor="#200c1d" stopOpacity=".99" />
          <stop offset=".68" stopColor="#301023" stopOpacity=".98" />
          <stop offset=".735" stopColor="#481325" stopOpacity=".96" />
          <stop offset=".746" stopColor="#773020" stopOpacity=".78" />
          <stop offset=".755" stopColor="#ffe1a1" stopOpacity=".84" />
          <stop offset=".77" stopColor="#ffa048" stopOpacity=".54" />
          <stop offset=".82" stopColor="#f2592c" stopOpacity=".17" />
          <stop offset="1" stopColor="#ee4a1a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-918" y="-225" width="1254" height="627" fill="#140b1c" opacity=".32" />
      <circle r="198" cy="-3" fill={'url(#' + corona + ')'} />
    </g>
  );
}

function Detail({ name, next }: { name: Scene; next: boolean }) {
  switch (name) {
    case 'Belfry':
      return <Bell ringing={!next} />;
    case 'Vespers':
      return (
        <g data-bell={next ? 'still' : 'ringing'}>
          {!next && <image href={vespers} y="-384" width="1024" height="1536" />}
        </g>
      );
    case 'Rookery':
      return next ? <RookeryAtRest /> : null;
    case 'Eclipse':
      return next ? <Totality /> : null;
    // Use the matched full-width prints. Clipping just the smoke introduced
    // a hard edge through the glow of the lit candle.
    case 'Vigil':
      return next ? <image href={wick} y="-1152" width="1024" height="1536" /> : null;
    case 'Hourglass':
      return next ? <image href={wick} y="-384" width="1024" height="1536" /> : null;
    case 'Ember':
      return next ? <image href={vespers} y="-1152" width="1024" height="1536" /> : null;
  }
}

export function SessionScene({ name, next }: { name: Scene; next: boolean }) {
  const [source, top, height] = plates[name];
  const width = height === 627 ? 1254 : 1024;
  return (
    <div className="scene-window" aria-hidden="true">
      <svg className="session-scene" viewBox={`0 1 ${width} ${height - 2}`}>
        <image href={source} y={-top} width={width} height={height === 627 ? 1254 : 1536} />
        <Detail name={name} next={next} />
      </svg>
    </div>
  );
}
