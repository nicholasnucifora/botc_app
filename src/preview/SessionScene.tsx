import { useId, type ReactNode } from 'react';
import arches from './arches.webp';
import evening from './evening.webp';
import vespers from './vespers.webp';
import wick from './wick.webp';
import town from './town.webp';
import midnight from './midnight.webp';
import type { homeScenes } from './sample';

type Scene = (typeof homeScenes)[number]['name'];

// Each plate is a horizontal strip from a print. Keep its original coordinates
// for the cut-outs, so they line up at every screen width and pixel density.
const plates = {
  Raven: [arches, 0, 512],
  Vespers: [arches, 1024, 512],
  Belfry: [arches, 512, 512],
  Rookery: [evening, 1024, 512],
  Ember: [vespers, 768, 384],
  Hourglass: [wick, 0, 384],
  Vigil: [wick, 768, 384],
  Midnight: [town, 0, 627],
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

function Bell({ warm, ringing }: { warm: boolean; ringing: boolean }) {
  // Leave the original timbers and the pin fixed. Only the bell swings.
  const angle = warm ? (ringing ? 21 : -7) : ringing ? 5 : -15;
  return (
    <g transform={warm ? 'translate(811 89) scale(1.06)' : 'translate(833 67)'}>
      {ringing && (
        <path
          fill="#ffcf83"
          d="M-236 119Q-246 269 -62 321Q-248 282 -236 119M-205 170Q-192 254 -101 286Q-198 259 -205 170"
        />
      )}
      <g transform={'rotate(' + angle + ')'}>
        {warm ? (
          <g transform="translate(-784 -64)">
            <Cutout outline="M775 95L776 76Q783 71 793 76L792 95Q827 100 829 111Q855 121 860 154Q870 221 899 258Q979 347 792 354L790 362H776L774 354Q589 347 652 273Q695 220 707 148Q710 121 741 111Q742 102 775 95Z">
              <image href={vespers} width="1024" height="1536" />
            </Cutout>
          </g>
        ) : (
          <g transform="translate(-833 -579)">
            <Cutout outline="M821 604L824 576Q831 568 839 578L839 601Q875 604 891 635Q911 655 907 696Q901 747 918 801C963 900 814 870 785 864L777 870L762 866L762 855C639 812 629 768 692 734Q733 713 760 650Q775 623 801 615Q805 605 821 604Z">
              <image href={evening} width="1024" height="1536" />
            </Cutout>
          </g>
        )}
      </g>
      <g transform={warm ? 'rotate(17)' : 'rotate(-18)'}>
        <path d="M-20 16H18V25H-20Z" fill="#31191a" stroke="#140e14" strokeWidth="2" />
        <path d="M-20 17H18" stroke="#d5964e" strokeWidth="2" />
      </g>
      {warm ? (
        <g transform="rotate(17) translate(-784 -63)">
          <Cutout outline="M755 32H769V95H755ZM798 32H812V95H798Z">
            <image href={vespers} width="1024" height="1536" />
          </Cutout>
        </g>
      ) : (
        <g transform="translate(-833 -579)">
          <Cutout outline="M812 557L824 553L817 602L805 606ZM843 547L855 543L848 598L836 599Z">
            <image href={evening} width="1024" height="1536" />
          </Cutout>
        </g>
      )}
    </g>
  );
}

function Detail({ name, next }: { name: Scene; next: boolean }) {
  if (name === 'Vespers' || name === 'Belfry')
    return <Bell warm={name === 'Vespers'} ringing={next} />;
  if (name === 'Midnight')
    return (
      <g transform="translate(983 295)" fill="#260f1a">
        <path
          transform={next ? 'rotate(-7)' : 'rotate(-60)'}
          d="M-5 10V-45L-11-59L0-91L11-59L5-45V10Z"
        />
        <path
          transform={next ? 'rotate(0)' : 'rotate(54)'}
          d="M-4 10V-78L-9-86L0-119L9-86L4-78V10Z"
        />
        <circle r="11" />
      </g>
    );
  if (!next) return null;
  switch (name) {
    case 'Raven':
      return (
        <Cutout outline="M678 84Q684 63 716 56Q748 30 790 69L798 79L844 104L827 100L868 131L855 124L906 181L891 175L927 223L915 217L932 247L911 240L927 289L889 255L825 207L814 201L806 214L818 220L798 217L795 209L801 202L794 195L781 210L760 215L776 203L785 192Q752 169 739 140L738 147L733 123L728 136L725 116L717 125L722 100L713 106L723 89Q719 69 678 84Z">
          <image href={evening} width="1024" height="1536" />
        </Cutout>
      );
    case 'Rookery':
      return (
        <Cutout outline="M788 327L786 290L828 297L849 324L851 273H876L878 320L931 278L944 303L894 350L889 370H844L826 337Z">
          <image href={midnight} x="780" y="266" width="170" height="170" />
        </Cutout>
      );
    case 'Ember':
      return (
        <Cutout outline="M508 0H1024V368L939 355L901 302L856 295L789 294L721 282L508 256Z">
          <image href={vespers} y="-1152" width="1024" height="1536" />
        </Cutout>
      );
    case 'Hourglass':
      return (
        <Cutout outline="M699 75H850V330H699Z">
          <image href={wick} y="-384" width="1024" height="1536" />
        </Cutout>
      );
    case 'Vigil':
      return (
        <Cutout outline="M623 0H892V258H681L623 186Z">
          <image href={wick} y="-1152" width="1024" height="1536" />
        </Cutout>
      );
    case 'Eclipse':
      return <circle cx="925" cy="219" r="142" fill="#200c1b" />;
  }
}

export function SessionScene({ name, next }: { name: Scene; next: boolean }) {
  const [source, top, height] = plates[name];
  const width = source === town ? 1254 : 1024;
  return (
    <div className="scene-window" aria-hidden="true">
      <svg className="session-scene" viewBox={`0 1 ${width} ${height - 2}`}>
        <image href={source} y={-top} width={width} height={source === town ? 1254 : 1536} />
        <Detail name={name} next={next} />
      </svg>
    </div>
  );
}
