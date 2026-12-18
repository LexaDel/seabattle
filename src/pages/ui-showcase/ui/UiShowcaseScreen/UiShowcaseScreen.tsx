import { Button, Input } from '@/shared/ui';
import { SHOWCASE_BUTTON_GROUPS, SHOWCASE_INPUT_FIXTURES } from '@/test/fixtures';

import './UiShowcaseScreen.scss';

export const UiShowcaseScreen = () => (
  <main className="ui-showcase">
    <h1>UI Showcase</h1>

    <section data-testid="button-showcase" className="ui-showcase__section">
      <h2>Buttons</h2>

      {SHOWCASE_BUTTON_GROUPS.map((group) => (
        <div key={group.id} className="ui-showcase__row">
          {group.items.map((item) => (
            <Button key={item.label} variant={item.variant} size={item.size} disabled={item.disabled}>
              {item.label}
            </Button>
          ))}
        </div>
      ))}
    </section>

    <section data-testid="input-showcase" className="ui-showcase__section">
      <h2>Inputs</h2>

      {SHOWCASE_INPUT_FIXTURES.map((input) => (
        <div key={input.id} className="ui-showcase__row">
          <Input {...input} />
        </div>
      ))}
    </section>
  </main>
);
