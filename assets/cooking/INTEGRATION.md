# V3 module interface (standalone)

```js
import {buildKitchen, createCooking} from './cooking.js';
const kitchen=buildKitchen(scene,{origin:[7.2,0,5.8],rotation:0});
// sync scene build; original fallback textures rendered while real 2K maps load
await kitchen.ready; // [true,true,true] on successful 3 scanned material bundles
colliders.push(...kitchen.colliders);
const cook=createCooking({
  getState:()=>sharedState,  // {day: monotonically increasing integer, season,inventory:{id:qty}}
  consume:costs=>inventory.consumeAtomically(costs), // must return sync true; false = no mutation
  add:(items,meta)=>inventory.add(items,meta), // false = reject; true/undefined = success
  advanceDays:n=>calendar.advance(n),
  applyEffects:(effects,meta)=>life.applyMeal(effects,meta),
  onChange:(snapshot,event)=>saveKitchen(snapshot),
  onState:snapshot=>kitchen.setCookingState(snapshot),
  snapshot:loadedKitchenSnapshot
});
```

Link `cooking.css` in the host document. Route scene events with `meta.type==='cooking'` to `cook.open(meta.id)` (`board`, `hearth`, `pantry`, `jar`). Pause scene navigation during `fuxue:cooking` custom event with `detail.open`. Call `kitchen.update(dt, environment)` during scene updates; `cook.tick()` can synchronize jar readiness when the shared calendar advances. Cooking in-progress timing advances locally only while the cooking overlay is visible (paused on exit), so no cooking penalty while away. Serialize `cook.getSnapshot()`, load with `cook.loadSnapshot(snapshot)`. The onChange callback fires on state transitions, and at low frequency during ongoing cooking. Prefer debounced save in the host.

Canonical ingredient IDs: `rice, egg, bokchoy, cabbage, bambooShoot, lotusRoot, pumpkin, mushroom, sweetPotato, wheat, scallion, carrot, fish, tofu, tea`. Optional `itemAliases` adapts another inventory's labels. Recipes appear in availability/season order. Exact canonical IDs remain distinct (never sum separate crop inventories). Dish products IDs: `meal-greens-egg, meal-bamboo-rice, meal-lotus-porridge, meal-pumpkin-rice, meal-mushroom-soup, meal-sweetpotato-rice, meal-scallion-noodles, meal-riverfish-soup, meal-seasonal-greens, meal-egg-rice, meal-garden-rice`. Virtual collectible `riceWine`. Host may provide `outputIds` map to adapt product IDs. The `meta` passed to add for dishes contains grade and effects; `onEvent` provides cook-start, meal-made, meal-eaten, jar-sealed and jar-collected. Use one effect application callback, not both onEvent and applyEffects. The game logic can be tested independently using `createCookingGame(options)` without DOM/rendering; see its source signatures.

Room-size footprint: approximately 3.6 × 2.6 m, local Y-up and +Z entrance. `colliders` are transformed world-space THREE.Box3. No surrounding room structure, person, copyrighted art, real-world fermentation recipe, network upload, or online account is included.
