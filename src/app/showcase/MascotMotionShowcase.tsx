import { useState } from 'react';

import { Button } from '@/components/Button';
import { MascotMotion } from '@/components/MascotMotion';
import { DEFAULT_MASCOT_LOOK, MascotLookContext } from '@/components/mascotLook';
import type { MotionState } from '@/components/motionPose';
import { accessoryPart } from '@/features/character';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

const SOCKS = ['none', 'red-stripe-socks', 'christmas-socks'] as const;
const ACTIVITIES = ['walk', 'run', 'ride'] as const;
const STATES = ['move', 'rest', 'pant'] as const satisfies readonly MotionState[];

// 運動畫面的角色：不穿與兩種襪子，各配健走、跑步、騎車，可切換運動中、休息、暫停喘氣
export function MascotMotionShowcase() {
  const [state, setState] = useState<(typeof STATES)[number]>('move');
  const text = zhTW.showcase.mascotMotion;

  return (
    <ShowcaseSection title={zhTW.showcase.sections.mascotMotion}>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="sr-only">{text.state}</legend>
        {STATES.map((item) => (
          <Button
            key={item}
            size="dialog"
            variant={item === state ? 'primary' : 'white'}
            aria-pressed={item === state}
            onClick={() => setState(item)}
          >
            {text.states[item]}
          </Button>
        ))}
      </fieldset>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {SOCKS.flatMap((sock) =>
          ACTIVITIES.map((type) => (
            <figure
              key={`${sock}-${type}`}
              data-testid="mascot-motion-card"
              className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3"
            >
              <MascotLookContext
                value={{
                  ...DEFAULT_MASCOT_LOOK,
                  sock: sock === 'none' ? undefined : accessoryPart(sock),
                }}
              >
                <MascotMotion type={type} state={state} className="h-40 w-full" />
              </MascotLookContext>
              <figcaption>
                {text.sock[sock]}・{text.activity[type]}
              </figcaption>
            </figure>
          )),
        )}
      </div>
    </ShowcaseSection>
  );
}
