# ShopKeeperRPG — Game Design Document

**Version:** 0.1 — Design foundation  
**Date:** December 19, 2026  
**Working title:** ShopKeeperRPG  
**Genre:** Cozy fantasy shopkeeping simulation / management RPG  
**Development plan:** Browser prototype first; Godot 4 game second.  
**Target:** Approximately three hours for an initial complete campaign, subject to playtesting.

This document consolidates the project discussions and provides an implementation foundation. Confirmed creative decisions are distinguished from recommended systems, proposed numbers, and open questions. It is a design brief, not evidence that any of the systems have already been built.

---

## 1. Game vision

The player runs an equipment shop in a fantasy RPG world. Instead of playing the warrior who explores dungeons and defeats monsters, the player is the person who equips, advises, and supports the adventurers.

Customers return after their adventures, become more experienced, encounter setbacks, and develop into powerful adventurers. The shopkeeper can commission expeditions, obtain increasingly interesting inventory, form business relationships, and indirectly influence what happens in the world.

Heroes, villains, merchants, guilds, and other inhabitants all need goods and services. The player may assist heroes, frustrate villains, or profit from supplying them. Most relationships and everyday transactions should be pleasant and reliable. A few sinister characters and unexpected developments give the otherwise cozy world contrast.

**Player fantasy:** Build a beloved or influential fantasy equipment shop and watch the RPG world develop around you.

### 1.1 Design pillars

| Pillar | What the player does | Why it matters |
|---|---|---|
| Commerce | Buy, display, price, sell, repair and acquire inventory | Establishes the routine and business decisions |
| Expertise and mentorship | Understand adventurers, equipment, monsters and dungeon threats; offer advice | Gives the player expertise beyond buying low and selling high |
| Expeditions | Commission adventurers to recover materials, treasures and equipment | Connects adventurer progression to the shop's progression |
| World simulation | Respond to news, customer outcomes, hero–villain conflicts and changing markets | Creates consequences and variety with relatively little bespoke writing |

### 1.2 Confirmed direction and scope boundaries

- Cozy first. No hard game-over state, bankruptcy ending, or permanent campaign failure.
- Adventurers do **not permanently die**, including when the player deliberately recommends a dangerous expedition. Failure is an opportunity to recover, learn, and return stronger.
- Advise adventurers with tips as well as equipment; warn overambitious adventurers away from dungeons they are not prepared for.
- Commission expeditions. This is a major way to obtain better and more unusual products to sell.
- Include genuinely evil and sinister fantasy NPCs. They need not be morally gray, sympathetic or misunderstood.
- Allow players to undermine villains with unsuitable or defective gear or dangerous expedition recommendations, or deliberately help them and profit from their success.
- Include occasional dishonest NPCs who try to sell the player bad goods. A major betrayal should be rare, surprising and conditional, not a repetitive random punishment.
- Avoid depending on a large visual-novel writing pipeline. Character growth and stories should primarily emerge from game systems.
- Begin with a playable web game, then move the validated design and data to Godot. Choose engineering patterns that make the port practical.

### 1.3 Recommended production constraints

- Start with one shop and a menu-based presentation. No explorable dungeon levels or player-controlled combat are required.
- Use portraits, item icons, illustrated location cards, modest interface animations, and concise text.
- Preserve recognizable recurring characters, even where their routine behavior and adventures are simulated.
- Prefer reusable data and event templates over bespoke scenes or scripts for every transaction.
- Three hours is a content target to validate, not a guarantee of enjoyment or a minimum time commitment.

---

## 2. The core loop

### 2.1 Daily loop

1. **Prepare:** Read the latest regional news, guild notices, adventure reports and supplier offers. Inspect inventory, money, pending shipments and commitments.
2. **Stock:** Purchase merchandise or arrange deliveries. Select items to display, set prices and prepare special orders.
3. **Serve:** Process routine shoppers efficiently. Give important adventurers equipment recommendations and advice. Negotiate selected purchases.
4. **Plan:** Accept or arrange contracts, commission expeditions, discuss party formation, and make supplier or workshop orders.
5. **Resolve:** Advance the day. Expeditions and shipments progress; adventurous customers gain experience, recover or return; the economy and regional situations update.
6. **Reflect:** Review shop results, discover items and monster information, and plan tomorrow.

The daily loop should be player-paced. Actions and transitions do not depend on real-time deadlines. The player can inspect information and think before committing a decision. The exact number of customers or actions per day is tunable.

### 2.2 Longer-term loop

Stock goods → equip and advise adventurers → adventurers gain experience and knowledge → commission stronger adventurers for expeditions → obtain rare goods/materials → expand the shop's selection → attract more interesting customers → reach new locations and opportunities.

These are interconnected loops, not four unrelated menus. For example, safer roads create reliable deliveries; a specialist item can let a customer complete a new expedition; that expedition can reveal materials needed for the next inventory tier.

### 2.3 A typical encounter

An ambitious young warrior is planning to visit the Ashen Crypt (difficulty 8) while only at level 4, with an iron sword and leather armor.

The player can inspect their equipment, known traits, budget and the available information about the crypt. Options include:

- Sell equipment suited to the expected undead threat.
- Recommend a less dangerous dungeon to build experience.
- Suggest recruiting a healer or other complementary adventurer.
- Suggest supplies and retreat precautions.
- Warn them against going, even when this sacrifices a sale.
- Let them make their own decision or sell them whatever they request.

Their personality, trust in the player, willingness to spend and current plans determine whether they accept the advice. The player later receives a readable outcome explaining the major factors. A failed attempt might reveal a new weakness or hazard. The adventurer recovers, improves their equipment and returns stronger.

---

## 3. Shopkeeping

Shopkeeping must be enjoyable as its own system, not merely a screen for equipping heroes.

### 3.1 Inventory and display

- Inventory consumes working capital and limited storage; expansion offers more capacity.
- Display space determines which products routine shoppers can discover. The player can still retrieve stored inventory for a special request.
- Track quantities for ordinary items; individually track gear when condition, hidden properties, appraisal status or provenance matters.
- Categories: weapons, armor, shields, accessories, consumables, materials and artifacts. Final category count is flexible.
- Keep useful low-tier gear affordable and relevant. A specialized silver sword can remain valuable against an undead threat even after a general-purpose steel weapon becomes available.
- Overstocking ties up money; unpopular goods can be discounted, traded back, repurposed or moved to storage. No permanent loss of the ability to play.

### 3.2 Customer types

| Customer | Typical needs |
|---|---|
| Routine townspeople / guards | Standard equipment and maintenance |
| Hunters | Supplies, protective gear and specialized tools |
| Merchants | Protection for trade routes and transport |
| Collectors | Unusual artifacts or rare finds |
| Guild representatives | Bulk orders and contracts |
| Nobles | Premium or prestigious equipment |
| Recurring adventurers | Quest-specific equipment, consumables, advice and expeditions |
| Sinister customers | Gear or information that helps accomplish evil ambitions |

Routine customers should require very few interactions: present an order, accept or reject the sale, optionally substitute a suitable item. Recurring adventurers are the deeper interactions. Requiring a full consultation with every customer would become repetitive over three hours.

### 3.3 Sales workflow (recommended first prototype)

1. Customer arrives with a request, budget, and relevant traits.
2. Open the customer card and filter merchandise by request.
3. Select one or more items to recommend or let a routine shopper purchase a displayed item.
4. Show price, compatibility, budget and available knowledge about suitability.
5. Accept, adjust or negotiate an offer. Special customers may request alternatives, decline, or accept a partial order.
6. On acceptance, transfer gold and goods, clear the completed order, update equipment/trust/reputation, and write a transaction record.
7. Provide a brief acknowledgement or useful feedback. The next customer can arrive without a long dialogue.

Do not charge the player twice, sell unavailable inventory, or allow a canceled sale to change stock. The same transaction rules apply regardless of UI or game engine.

### 3.4 Pricing and demand

Items have base values, acquisition costs and condition. The player sets asking prices. Customer budget, urgency, willingness to pay, reputation, scarcity, competing options, shop specialization and news may affect acceptance.

- Higher margins need not always be better: raising prices may reduce sales volume or repeat business.
- Routine transactions need not all involve haggling. Reserve direct negotiation for expensive items, special orders, unusual purchasers or a player-selected offer.
- Distinguish quantity sold, revenue, cost of goods, net business result and cash available. The player should be able to understand why money changed.
- Show relevant market information and recent sales so decisions are learnable.
- Avoid a single infinitely profitable buy/sell arbitrage loop or extreme price feedback caused by very small market samples.

No mandatory daily profit quota. Low profits slow expansion, but do not end the game.

### 3.5 Suppliers

| Supplier | Strength | Limitation |
|---|---|---|
| Local blacksmith | Reliable basic gear; repairs and custom orders | Limited material and recipe selection |
| Wholesaler | Affordable common stock and bulk quantities | Capital committed to orders |
| Traveling merchant | Rare, unusual or imported goods | Irregular availability; an occasional dishonest seller |
| Alchemist | Consumables, specialty preparations | Limited stock or ingredient requirements |
| Adventurers | Recovered loot, used gear and materials | Variable condition and availability |
| Distant merchant | Regional products and imports | Shipping delays |
| Guild auction / broker | Exceptional treasures later in the game | Competition, variable opportunities |

Supplier relationships can improve access, reliability, prices and special offers. Begin with a small subset. A single supplier screen can support several suppliers without requiring unique scenes.

### 3.6 Services and contracts (expansion candidates)

- Repair damaged equipment and purchase secondhand goods.
- Appraise unknown items, discover hidden traits and check items offered by suspicious sellers.
- Arrange upgraded or custom equipment via partner craftsmen rather than building a complex crafting minigame.
- Fulfill bulk guild contracts, special orders and scheduled deliveries.
- Upgrade shelves, storage, a workshop/appraisal station, ordering reliability, an assistant or display facilities.

An assistant may automate routine sales after the core transaction is enjoyable. Avoid implementing several service minigames before the core loop is tested.

---

## 4. Adventurers and mentorship

### 4.1 Adventurer data and lifecycle

Adventurers are persistent simulated characters, not disposable procedurally generated customers. Proposed fields:

- Stable ID, display name, portrait key, class, archetype, personality traits and alignment/role.
- Level, experience, combat capabilities, current equipment, consumables and gold.
- Trust toward the shopkeeper, reputation, confidence and preferred tactics.
- Party membership, current goal, known discoveries, current location and activity status.
- Conditions such as recovering, preparing, traveling or available.
- Adventure history, notable interactions and relevant narrative flags.

A fixed cast of named adventurers is recommended for emotional attachment. Use configurable traits and task templates to generate variety without a large script for each NPC. No name or character roster is finalized in this document.

### 4.2 Personalities and advice

| Trait | Typical influence |
|---|---|
| Ambitious | Chooses challenging goals or overestimates readiness |
| Cautious | Prefers preparation and manageable expeditions |
| Arrogant | May dismiss warnings and favor confidence |
| Frugal | Avoids costly recommendations |
| Reckless | Accepts greater risk and may retreat later |
| Disciplined | Consistently follows trusted advice and plans |

Advice should be actionable: equipment selection, supplies, alternate dungeon, recruit a companion, exploit a weakness, or retreat if circumstances become unfavorable. Advice acceptance is influenced by known information, personality, trust, existing obligations and preferences. It is not guaranteed.

The player should understand why an NPC accepted or declined an important recommendation. Avoid turning all interaction into arbitrary yes/no rolls.

### 4.3 Knowledge and preparation

Exploration need not be directly playable. A dungeon card, quest description, report and monster encyclopedia can convey the relevant threats.

| Example threat | Useful knowledge and preparation |
|---|---|
| Undead crypt | Silver or blessed equipment; restoration supplies |
| Frozen ruins | Insulated armor and preparation for cold |
| Stone golem | Impact or anti-armor equipment instead of ordinary cutting attacks |
| Swamp hydra | Poison protection and supplies |
| Wraith | Magical equipment capable of affecting incorporeal enemies |
| Fire drake | Heat protection, frost-oriented equipment |

These are example content, not finalized balance rules. Unknown facts are discovered through reports, clues, guild information and encounters. Knowledge of a monster or location can persist in the encyclopedia and inform later recommendations.

### 4.4 Retreat, recovery and growth

Failure is not death. Possible results include successful completion, partial success, retreat, damaged or occasionally lost gear, injury, temporary unavailability, and discovery of new information.

Adventurers may return to the shop needing repairs, new supplies or a different plan. They can improve their confidence, learn from mistakes, attempt an easier quest, regroup and try the harder expedition later. Reward partial progress and reasonable risk-taking so failure has useful consequences.

An emergent story might involve a novice buying a basic weapon, ignoring an early crypt warning, retreating, learning of the threat, accepting advice later, upgrading their gear and finally succeeding. Short report templates and persistent character history can communicate this without bespoke scenes for every branch.

### 4.5 Parties and sponsorship (recommended after basic advice)

- Introduce or recommend complementary adventurers: frontline support, healing, magical damage, scouting or other capabilities suited to a quest.
- Respect scheduling, existing party memberships, relationships and availability.
- Sponsor an adventurer with equipment or monetary support in exchange for an agreed share of rewards or recovered treasure.
- Keep sponsorship optional, distinguish it from a normal purchase, and make the potential reward/risk understandable.

Do not begin with a complex party relationship simulator. Initially, a party is a list of members with complementary coverage, shared goal and expedition availability.

---

## 5. Expeditions and equipment progression

Commissioned expeditions are central to progression. The player does not personally fight or explore a level; they decide who to send, what to retrieve, how to prepare, and what reward or share of loot to agree upon.

### 5.1 Expedition workflow

1. Discover an opportunity through news, a guild notice, a merchant, or an adventurer (dungeon treasure, raw material, rare item, rescue/survey, artifact recovery).
2. Inspect the destination, difficulty, expected reward, duration, known hazards and uncertainty.
3. Choose an available adventurer or party; check readiness.
4. Offer a reward and equipment/supplies or agree on sponsorship terms.
5. Confirm and reserve the required items/gold. Assign expedition status and schedule its resolution.
6. Advance game time. The party returns with a result and report.
7. Deliver earned rewards or recovered goods/materials, apply experience and recovery, record knowledge and pay the agreed fee according to the contract.
8. Use loot directly, appraise it, sell it, repair it, or commission a craftsman to turn materials into goods.

An adventurer can also pursue independent quests with their own equipment and priorities. Commissioning is the proactive player-driven path and must not be the only way for adventures to happen.

### 5.2 Example acquisition chain

| Stage | Opportunity | Player payoff |
|---|---|---|
| Early | Local iron stock and simple expeditions | Basic weapons, supplies and used gear |
| Mid | Commission a silver mine or related expedition | Silver material; commission a blacksmith to make undead-specialist weapons |
| Later | Equip a party to face a fire drake | Heat-resistant scales; commission specialized protective armor |
| Advanced | Sponsor a veteran party to retrieve an artifact | Exceptional product, exclusive order or new expedition opportunity |

The equipment acquired improves future adventures, which unlock further inventory opportunities. Specific resources and recipes create lateral progression as well as stronger equipment.

### 5.3 Recommended resolution model

Use an abstract, explainable simulation rather than recreating every monster attack.

Readiness depends on adventurer level/experience, equipped stats and condition, party capability coverage, supplies and useful tips. Compare these to dungeon difficulty and threat requirements. Evaluate preparation gaps and a bounded uncertainty term. Good preparation should reliably improve the distribution of outcomes; a sufficiently prepared party should not be routinely punished by unexplained bad luck.

Possible outcomes: success, partial success/reward, retreat, injury/recovery, damage to gear, knowledge discovery. No death result exists. A failed commission cannot strand the player's progress permanently. The exact gold rewards, probabilities, duration, experience curve and readiness weights are tunable prototype values.

In addition to the result, expose meaningful reasons such as “cold protection was insufficient” or “the silver weapon countered undead resistance.” This lets players learn rather than guess at hidden simulation math.

Loot pools, material quantities, reward rules and threat tags live in content data and are resolved by the same algorithm for all expeditions.

---

## 6. World simulation, villains and unusual encounters

### 6.1 World state

Use a compact set of regions, dungeons, supply routes, factions and active situations. The player can inspect a map or list of locations, guild reports and a short news feed.

Events change actual world state, not just flavor text:

| Event | Potential effect |
|---|---|
| A dungeon is discovered | New adventuring destinations and relevant equipment demand |
| Trade route is disrupted | Delivery delays, supply scarcity and price changes |
| Adventurers clear a dangerous road | Delivery reliability improves |
| A mine is reclaimed | Metal/material availability increases |
| Defending a village succeeds | Local trade and customer opportunities improve |
| A dangerous creature migrates | New threats and demand for counter-equipment |
| A guild expands | Bulk orders, customers and expedition opportunities |
| Adventuring tournament | Demand for premium gear and supplies |
| A villain gains power | Altered jobs, regional conditions or illicit trading opportunities |

Each event has triggers, effects, duration, recurrence limits and a short report. Effects should be bounded, understandable and recoverable. Do not simulate an entire geopolitical world initially; a handful of variables and multi-stage situations are enough to produce meaningful consequences.

### 6.2 Genuine sinister and evil NPCs

Include clear villains rather than forcing every character into moral ambiguity.

| Archetype | Goal |
|---|---|
| Dark knight | Seize control of a region |
| Bandit leader | Expand criminal activity or disrupt trade routes |
| Necromancer / forbidden sorcerer | Obtain forbidden artifacts or raise an undead force |
| Cult leader | Awaken a dangerous supernatural entity |
| Corrupt noble / warlord | Dominate settlements and weaken their defenders |

The exact recurring villain cast is open; the prototype only needs one. Give each villain persistent goals, available equipment, activity, current power and consequences of success.

The player can refuse service, charge more, withhold powerful items, knowingly sell unsuitable/defective/cursed equipment, offer bad information or recommend an overly dangerous dungeon. They can also equip heroes, sponsor opposing parties and commission recovery of an artifact before the villain gets it.

Alternatively, a player can deliberately supply villains, cooperate with them and profit from illicit or unusual opportunities. The same commerce, advice and expedition systems serve both routes. There is no requirement to make an entirely separate campaign. The player may change direction later.

Example: a heroic knight and a dark knight are independently attempting opposing goals in a region. Their equipment and preparation affect the simulated outcome. A successful villain might make ordinary trade less reliable but open an illicit supplier, while a successful defender may restore a route and increase ordinary business. Rival efforts can change the world without needing playable battles or permanent character deaths.

No global good/evil meter is necessary at first; individual character relationships, faction standings and world-state changes can communicate effects.

### 6.3 Dishonest commerce vs. betrayal

**Occasional scammers:** A merchant offers a counterfeit weapon, worthless "rare" material, disguised low-quality product, overpriced stock, cursed item or false report. The player can detect some scams with appraisal, known values, provenance or prior knowledge; accept the risk, decline, or learn from the purchase. A scam must not cause unavoidable financial ruin.

**Rare major betrayal:** A conditional, memorable event in a relationship the player has developed. Example: a ruthless mercenary becomes a reliable, profitable customer and offers an unusually generous sponsorship partnership. If the relationship, choice and event conditions are satisfied, they later withhold a contracted artifact. The player can pursue recovery through another commission, sever the partnership or continue dealing with the character.

Implementation guidelines:

- Major betrayal should be rare, surprising and optional in the sense that not pursuing the triggering route can avoid it.
- No betrayal should automatically follow every villain transaction. Most interactions and relationships remain reliable.
- Use persistent one-shot flags, eligibility conditions and an event-frequency cap. Recommended initial full-campaign cap: one major betrayal; a handful of dishonest transactions. These are tuning proposals, not mandated quotas.
- Preserve recovery options. The event cannot end the campaign or permanently kill an adventurer.
- Major betrayal is distinct from ordinary expedition failure, damaged equipment or a merchant making a bad offer.
- If possible, use a short bespoke event for the reveal and support it with systemic consequences rather than many pages of dialogue.

---

## 7. Cozy difficulty and player mastery

### 7.1 Setbacks, never hard failure

| Situation | Recovery/consequence |
|---|---|
| Low funds | Routine small sales, affordable restocking, liquidation or other accessible recovery |
| Overstocking | Discount, sell back, repurpose or hold goods |
| Poor recommendation | Reduced trust, retreat and useful knowledge, an opportunity to prepare better |
| Failed commission | Partial rewards or retry opportunities; recovery and resupply |
| Injury or lost gear | Temporary downtime and replacement needs |
| Unfulfilled order | Missed bonus, rescheduling or a recoverable relationship effect |
| Local villain success | Altered market, new constraints/opportunities and potential reversal |
| Scam or betrayal | Lost opportunity or resources, investigation/recovery/relationship choice |

System invariant: the campaign always has a path forward. Never charge mandatory expenses that leave no possible commerce or recovery. If funds reach zero, make at least one sensible income-generating action available (e.g., consignment, modest buyback or small no-upfront-cost request). The exact fallback may be chosen during testing.

No mandatory daily profit quotas, forced campaign restart, timed transaction pressure, permanent adventurer death, or intentionally cruel survival simulation. A finite 30-day campaign was discussed as a proposed structure, not a deadline where the player's game is taken away. Progress/ending systems should celebrate outcomes and allow a relaxed player to continue or return to free shopkeeping; the precise ending/continuation structure is open.

### 7.2 Skill expression

Good play should produce better outcomes rather than be necessary to survive:

- Anticipate emerging demand, rather than only replacing products that sold yesterday.
- Keep enough working capital and avoid tying all funds up in slow inventory.
- Understand monster and location requirements; prioritize suitable equipment over raw stats.
- Recognize when an ambitious adventurer is unprepared and adjust the plan.
- Select good expedition parties and spend resources wisely.
- Build long-term relationships, reliable suppliers and an adventuring network.
- Recognize scams and unusual acquisition opportunities.
- Choose which characters or factions to assist and create noticeable regional outcomes.

Optional challenging commissions, collection goals, reputation achievements and high-value contracts are good mastery targets. Do not make optimization mandatory for the relaxed cozy audience.

---

## 8. Campaign, progression, and content plan

### 8.1 Proposed three-hour structure

| Approximate real playtime | Focus | New opportunities |
|---|---|---|
| 0–30 min | Learn the shop; advise your first customers | Common stock, simple routine orders and beginner expeditions |
| 30–60 min | Build customer and supplier relationships | Special orders, stronger knowledge, advice and recurring returns |
| 60–90 min | Expand inventory | Commission expeditions, recover rare materials, craft/repair partnerships |
| 90–120 min | Shape the local world | New locations, regional demand, party preparation and opposing NPC goals |
| 120–150 min | Become established | Better facilities, veteran adventurers, competing contracts and profitable opportunities |
| 150–180 min | Reach a meaningful milestone | Landmark expedition, artifact or major regional situation; reflect on the shop's impact |

This pacing is illustrative. Do not time-gate content rigidly. Three hours could be longer or shorter depending on player choices, pace and the result of playtests. A proposed 30-day campaign implies about six minutes per day on average; this is a pacing estimate, not a countdown.

Possible completion goals: recognition by the guild, development of legendary adventurers, shop renown, a major expedition or regional resolution. Different outcomes can acknowledge the player's choices. No specific story ending or win condition is yet approved.

### 8.2 Illustrative initial content budget

| Content | First vertical slice | Full three-hour target (provisional) |
|---|---:|---:|
| In-game days | 7 | About 30 or milestone-based equivalent |
| Recurring adventurers | 3 (+ optional villain after loop works) | 10–15 |
| Equipment/items | 15–20 | 60–80 |
| Expedition/dungeon templates | 4 | 8–12 locations |
| Monster types/threat families | 4–6 | 15–20 |
| Suppliers | 2–3 | 4–6 |
| World-event types | 3–4 | 10–15 |
| Recurring villains | 0–1 in first iteration | 2–3 |
| Major betrayal | Not needed for the first core-loop test | 0–1 in any playthrough |
| Estimated playtime | 15–30 minutes | Approximately 3 hours |

These are authoring estimates, not a promise of pacing or final content. Reuse item categories, recurring cast, conditional dialogue and event templates to multiply combinations. Validate content variety before committing production effort.

### 8.3 Low-cost narrative approach

- Character introductions, distinctive dialogue lines and major milestone scenes are manually authored.
- Everyday customer requests use readable structured cards and a small variety of short templates, with values such as names, destination and equipment inserted safely.
- Adventure reports are assembled from actual outcomes, reasons, rewards, knowledge and recovery status. Do not generate arbitrary story text that contradicts simulation state.
- Chronicle each important relationship: first purchase, failed attempt, new achievement, commissioned quest, landmark success and any major betrayal.
- A news board shows changes to the world, market and available expeditions.
- The player gets a sense of character progression from seeing familiar faces, upgraded equipment, new goals and results. Full visual-novel routes are not required.
- Important milestones can receive a handful of specific lines. More writing can be added after the simulation works.

---

## 9. Player interface and feedback

Presentation is replaceable. The prototype can rely on a compact, responsive 2D interface, readable cards, and placeholder art.

| Screen or panel | Required information and actions |
|---|---|
| Shop floor / main hub | Current day and money, available customers, next activity, shortcuts to preparation and reports |
| Inventory | Search/filter, stock/condition, base and acquisition value, asking price, tags, display slots |
| Customer consultation | Portrait/name, request, gear, budget, known traits, destination, recommendation/offer/advice |
| Suppliers | Offers, quantities, price/terms, delivery estimates, order confirmation, relationship |
| Expedition board | Available goals and locations, party selection, readiness, uncertainty, costs, rewards, active expeditions |
| Encyclopedia | Discovered threats, counters, locations and item properties |
| News and world map/list | Regional conditions, events, changes to demand/supply, faction goals |
| Daily report | Sales, cash movements, quest outcomes, returned loot, relationship or world changes |
| Chronicle | Important adventurer milestones and shop history |
| Settings / save | Save, load, export/import, readability/audio settings if implemented |

Design for both mouse and touch-friendly interaction in the web version. No mandatory drag precision or hover-only information. Choose the final Godot input targets after the browser prototype; the simulation does not depend on the input device.

Use tooltips and a brief explanation of outcome factors. Show information available to the character/player, not undiscovered secret properties or exact future outcomes. Always separate estimated reward/risk from actual results.

---

## 10. Technical architecture — web first, Godot second

### 10.1 Transferability is a core requirement

We are validating the game design on the web, not attempting to build a web-specific game and later reverse-engineer it. Transfer **data, simulation rules, test fixtures, save schema, balance values, and event behavior**. The browser UI, styles, input/presentation code and storage implementation will be rebuilt for Godot.

Recommended web implementation: TypeScript or readable JavaScript using ES modules, JSON content and a minimal responsive HTML/CSS UI. TypeScript is useful for explicit data contracts, but the core must not depend on a UI framework. Godot 4's final simulation language (C# or GDScript) is intentionally not decided here. The user can choose later without changing content formats.

Do not assume JavaScript sources directly execute in Godot. Port the core rules explicitly into the chosen Godot language, using the same inputs, fixtures and expected results. Portable content and tests prevent a rewrite of design logic from scratch.

### 10.2 Layering

| Layer | Web responsibility | Godot equivalent to implement later |
|---|---|---|
| Content | JSON definitions for items, NPCs, dungeons, suppliers, events, recipes and tuning | Load the same JSON; optional conversion to Resources without changing canonical definitions |
| Domain | Typed, engine-independent structs/objects and validation | Plain C# classes or GDScript data classes/dictionaries |
| Simulation | Transaction, advice, expedition, economy, NPC and world rules | Equivalent functions/classes with the same rule contracts |
| Application | Validate commands, orchestrate state changes and emit domain events | Game-state/controller service, command dispatcher |
| Persistence adapter | Browser storage, export/import JSON | File-based persistence under Godot's user-data location |
| Presentation/input | HTML/CSS and UI components | Scenes, Control nodes, signals and input bindings |
| Testing | Headless fixtures and deterministic simulations | Run equivalent fixture tests without relying on scene/UI rendering |

The simulation may depend on content, domain types, a deterministic RNG and a clock abstraction. It must not depend on browser DOM elements, UI components, CSS, localStorage, browser time, web network calls, Godot Nodes, frame delta, tweens, signals, or physics.

### 10.3 Suggested source layout

```text
ShopKeeperGame/
  docs/
  content/
    items.json
    adventurers.json
    customers.json
    dungeons.json
    monsters.json
    suppliers.json
    recipes.json
    quests.json
    world_events.json
    dialogue_templates.json
    balance.json
  schemas/
    content.schema.json
    save.schema.json
  web/
    src/
      core/
        domain/
        rules/
        simulation/
        rng/
      app/
      adapters/
      ui/
  tests/
    fixtures/
    scenarios/
  godot/                  # Create after the slice is validated
```

This is a proposed folder structure, not existing project files. Keep names descriptive and code human-readable. Avoid excessive abstractions, deep class hierarchies and heavyweight ability or scripting frameworks. A schema, explicit functions and data-driven rules are sufficient for the initial shop simulation.

### 10.4 Static content versus mutable state

Definitions are immutable during a running game. Inventory, relationships, schedules and the discovered encyclopedia are mutable state that reference identifiers in definitions.

**Illustrative item definition** (values for demonstration only):

```json
{
  "id": "weapon_silver_sword",
  "name": "Silver Sword",
  "category": "weapon",
  "slot": "main_hand",
  "baseValue": 180,
  "stats": { "attack": 12 },
  "tags": ["silver", "anti_undead"],
  "stackable": false,
  "iconKey": "silver_sword"
}
```

**Illustrative dungeon definition:**

```json
{
  "id": "dungeon_ashen_crypt",
  "name": "Ashen Crypt",
  "difficulty": 8,
  "durationDays": 2,
  "threatTags": ["undead"],
  "recommendedTags": ["anti_undead"],
  "monsterIds": ["monster_skeleton"],
  "lootTableId": "loot_ashen_crypt"
}
```

**Illustrative gear instance:**

```json
{
  "instanceId": "item_0042",
  "definitionId": "weapon_silver_sword",
  "condition": 85,
  "acquisitionCost": 100,
  "askingPrice": 160,
  "appraised": true,
  "hiddenModifierIds": []
}
```

The final schemas should include references and validation for every identifier. Do not store live UI references or engine object paths in game-state files. Asset keys may map to web images and Godot resources separately.

### 10.5 Game state

Proposed portable save envelope:

```json
{
  "schemaVersion": 1,
  "contentVersion": "prototype_01",
  "day": 1,
  "phase": "prepare",
  "rngState": { "seed": 12345, "state": 12345 },
  "shop": {
    "gold": 250,
    "inventory": [],
    "display": [],
    "upgrades": []
  },
  "adventurers": [],
  "suppliers": [],
  "expeditions": [],
  "orders": [],
  "world": { "regions": [], "activeEvents": [], "eventFlags": [] },
  "knowledge": [],
  "history": []
}
```

This is an illustrative shape, not a finalized complete schema. Inventory ownership, customer state and queued actions must be defined unambiguously in the real schema. Save all information needed to resume a game without replaying or rerolling a transaction. Save files refer to content IDs, not copied definition blobs or browser-specific objects.

Use integer gold, integer quantities, integer day/phase indexes, and bounded integer basis points (0–10,000) for probability/price modifiers if needed. Use a documented rounding method. Avoid inconsistent financial floating-point calculations and language-specific date/time differences. Capacity, checks, rules and bounds belong to the simulation.

### 10.6 Commands and domain events

UI requests actions; simulation validates and performs them. The simulation is the sole authority on money, inventory ownership, progression and expedition outcomes.

| Command (examples) | Expected domain events (examples) |
|---|---|
| SetItemPrice | ItemPriceChanged |
| PlaceSupplierOrder | SupplierOrderPlaced |
| CompleteSale | SaleCompleted, EquipmentChanged when applicable |
| GiveAdvice | AdviceAccepted or AdviceDeclined |
| CommissionExpedition | ExpeditionStarted |
| AppraiseItem | ItemAppraised |
| RepairItem | ItemRepaired |
| AdvancePhase / EndDay | PhaseAdvanced / DayAdvanced, plus due events |

Events are typed data records containing IDs, quantities and reason codes, not HTML or Godot nodes. A presentation layer converts events into notification cards, short dialogue and reports.

Commands either commit the entire valid operation or reject it without mutating authoritative state. A sale confirmation must not be possible twice; invalid cost/quantity/ownership/accounting transitions are rejected explicitly. Persist action or event IDs if required for duplicate prevention.

### 10.7 Separate rule modules

| Module | Responsibilities |
|---|---|
| Inventory | Stack/instance tracking, moves, capacity, condition, reservation, ownership |
| Commerce | Price calculation, willingness to pay, offer validation, money transfer, cost ledger |
| Suppliers | Offers, ordering, shipment scheduling, stock refresh, reputation |
| Advice | Suitability and readiness estimates, trust/personality-based acceptance, chosen advice |
| Adventurers | Character activity, growth, equipment, recovery, independent plans |
| Expeditions | Party assignment, readiness, resolution, reward allocation, reports |
| Craft/repair/appraisal | Data-driven material conversion, condition, identification, service costs |
| World | Time, event eligibility, region/faction effects, market aggregates and opportunities |
| Narrative | Resolve report/detail templates from domain facts; one-shot milestone flags |
| Persistence | Versioning, integrity validation, migration and import/export |

Start small and expand only as the gameplay demands. Modules share explicit read-only inputs/results or flow through an application orchestrator, rather than silently modifying unrelated systems. A small shared GameState and explicit commands are preferable to unnecessary event-framework complexity.

### 10.8 Determinism and the day clock

Choose a deterministic seeded pseudo-random number algorithm documented identically on both engines, with fixed integer operations and test vectors. Do not use Math.random(), Godot's default random stream or wall-clock time for core outcomes. Persist the RNG state. Randomness occurs only during authorized simulation steps, never while the player previews an item or opens a panel.

Define stable iteration/tie-breaking order (sort by canonical IDs where order matters). Specify modifier order, clamping and rounding. Headless scenarios should yield the same gameplay records from the same content, seed and player commands on both platforms.

Proposed day-transition ordering:

1. Validate that in-progress offers are resolved/canceled.
2. Increment day and set preparation phase exactly once.
3. Process scheduled arrivals, recovery and deliveries in a documented stable order.
4. Resolve expeditions that are due; allocate rewards, experience, condition changes and discovered facts.
5. Resolve due world/faction events and update bounded regional demand/supply effects.
6. Generate eligible independent adventurer plans and new customer/supplier opportunities.
7. Commit the state, create report records and autosave.

Exact order can be changed during prototyping, but once tested it must be documented and kept identical in the port. Future scheduled outcomes use day indexes, not real-time timers.

### 10.9 Simulation formulas and tunable content

For first-pass readiness (illustrative, no final coefficients):

```text
partyReadiness = capabilityFromLevels
               + relevantEquipmentContribution
               + threatCoverageFromPartyAndSupplies
               + preparationBonus
               - conditionAndOtherPenalties

margin = partyReadiness - dungeonThreatDifficulty
outcome = resolveOutcome(margin, hazardCoverage, boundedSeededUncertainty)
```

Return an explanation and structured changes, never a death result. Choose readable integer formulas and tune them with fixtures. More preparation should generally improve readiness; gear that is ineffective against relevant enemies should be less helpful than exactly suited equipment. High-risk actions should be understandable even if precise risk is uncertain.

Commerce, restock availability, advice persuasion, return times, rewards, scam frequency, betrayal eligibility and world effects should likewise use data-configurable thresholds and weights in balance/content definitions, not duplicated magic numbers in UI code.

### 10.10 Saving and migrating to Godot

- Autosave at safe committed boundaries; offer manual save/load and explicit JSON export/import for the browser prototype.
- Browser storage is an adapter, not the canonical save format. Never store UI component internals in the export.
- Import checks schema version, required fields, IDs, valid ownership, numeric bounds and unsupported content. Reject invalid saves clearly or run explicit migrations; avoid silent state corruption.
- Include content version, save schema version, seeded RNG state and all pending expeditions/orders/event flags.
- Preserve stable IDs across ports. Do not rename published IDs casually; define migration mappings when needed.
- Godot can read exported portable JSON and map it to its own runtime data structures. The Godot adapter may then use the same format or a documented versioned successor.
- Keep prototype data fixtures and sample save files in the project. Do not promise cross-engine compatibility until verified with actual imported saves and scenario parity tests.

### 10.11 Content-authoring workflow

1. Add an item, NPC, threat, supplier, recipe or event as validated data with a unique ID.
2. Define tags and effects using a small documented vocabulary. Reuse consistent terms: e.g., anti_undead, heat_protection, poison_protection.
3. Add any short dialogue template and asset key; placeholder assets work during development.
4. Validate references, required fields, ranges, duplicate IDs, loot tables, recipes, event flags and text placeholders.
5. Open a debug test scenario to exercise the new content without playing the whole campaign.
6. Play a short test and adjust balance data rather than editing UI event handlers or engine code.

Prefer clear data fields and composable effect records over introducing Lua or a custom scripting language immediately. Script hooks can be considered if proven content needs cannot be expressed in the existing schema. This keeps human editing possible and reduces unnecessary port risk.

---

## 11. Prototype plan and acceptance criteria

### Phase 0 — Foundation

- Define content/save contracts and create initial JSON definitions.
- Implement basic state, deterministic randomness, validation, command handling and a minimal web UI.
- Create a developer reset/new-seed tool, a state inspector, transaction/event log and test fixtures.
- No Godot implementation or polished art yet.

**Exit:** Start a new game, inspect content, run headless domain tests, save/export/import a sample and reproduce a seeded run.

### Phase 1 — Playable shop

- Inventory, item pricing, two suppliers, budget-based sales and routine customers.
- A customer card for an important adventurer with equipment recommendation.
- Day progression and basic report.

**Exit:** A player can buy stock, serve customers, make and understand profits, manage limited inventory, and continue each day without a hard fail.

### Phase 2 — Advising and expeditions (vertical slice)

- Three recurring adventurers with different personalities/goals.
- Four quest/dungeon templates, threat tags, preparedness explanations and varying outcomes.
- Advice acceptance/decline, gear relevance, independent expeditions, commission board, rewards, repair/recovery and knowledge.
- At least one rare-material → custom equipment → harder expedition chain.
- A small set of relevant world events and supplier changes.
- Seven-day test content (target 15–30 minutes).

**Exit:** Players see an adventurer fail safely, recover and succeed when better prepared. A commission yields a usable item/material and changes future inventory. The player can make meaningful choices without extensive dialogue or actual dungeon exploration.

### Phase 3 — Content and replayability tests

- Expand routine/special orders, strategic purchasing and customer variety.
- Introduce optional party suggestions/sponsorship, services and shop upgrades as supported by testing.
- Add one villain with an opposing goal and allow aid or sabotage using normal shop actions.
- Add an occasional scam scenario; separately verify one conditional betrayal flow with recovery options.
- Tune progression toward the three-hour goal; add content only after the short loop is enjoyable.

**Exit:** Hero/villain support has understandable world effects; a betrayal never repeats unintentionally, does not break the cozy rules, and can be absent in another playthrough.

### Phase 4 — Godot port

1. Freeze a validated browser build, JSON content bundle and versioned golden scenarios.
2. Reimplement the shared domain, rule modules, clock and RNG in the chosen Godot language.
3. Run scenario parity tests prior to building rich scenes.
4. Recreate the interface with Godot Controls/dialogs, signals and input/presentation adapters.
5. Import a web export, advance the same scenario and verify equivalent meaningful state and results.
6. Complete visual/audio presentation and platform-specific polish.

The final Godot game is not required to reproduce the prototype's HTML or appearance. It is required to preserve tested gameplay and content behavior unless a documented design update intentionally changes it.

### 11.1 Automated tests

| Fixture/scenario | Required assertion |
|---|---|
| Valid sale | Correct gold/quantity changes; appropriate gear owner; one transaction |
| Insufficient stock/budget | Rejected with no partial changes |
| Duplicate confirmation | No second sale or reward |
| Supplier delay/arrival | Correct day, quantity, price and stock ownership |
| Full storage | Placement handled explicitly; no disappearing goods |
| Monster match | Relevant counter-equipment improves readiness over mismatched gear |
| Ambitious adventurer | Advice is evaluated with personality/trust, not always accepted |
| Underprepared expedition | Possible retreat/partial outcome and knowledge; no permanent death |
| Recovery and retry | Previously unsuccessful adventurer becomes available and can reattempt |
| Commission reward | Resource arrives once; recipe/service produces intended equipment |
| Villain support / obstruction | Distinct bounded world consequences; no hard failure |
| Scammer encounter | Appraisal can expose defined bad properties; recovery remains possible |
| Betrayal | Only eligible route triggers one-shot event; noneligible route does not; save/load does not repeat it |
| Depleted money | Recovery path remains available without restart |
| Save round trip | Save/import preserves relevant state and scheduled commitments |
| Seed replay | Same commands/seed/content produce same domain results; preview has no RNG side effects |
| Web-to-Godot parity | Golden scenarios yield equivalent state/events across implementations |

These are a minimum planned set, not tests already executed. Add unit tests for boundary values and invalid content references, plus simple multi-day randomized headless runs to find money/ownership/availability inconsistencies.

### 11.2 Playtest questions

- Is choosing and recommending gear interesting after ten customers? Does switching between routine sales and important adventurers help?
- Can a player explain why an adventurer failed and how to prepare them next time?
- Does a recurring customer feel like a developing character even without long dialogue?
- Is commissioning expeditions as satisfying as normal selling, and does recovered loot materially improve the shop?
- Are common goods still useful after rare goods are unlocked?
- Can relaxed players recover from mistakes without stress? Can skilled players see better outcomes?
- Are the intermittent scam and evil-NPC experiences surprising without making the game feel hostile?
- How quickly are players introduced to their next interesting decision? Which screens feel tedious?
- Does the short test produce a reason to play another day? If not, revise the core before adding 80 item definitions.

---

## 12. Open decisions and priorities

| Issue | Current status |
|---|---|
| Final title, setting and named cast | Open; use working title and example content |
| Day count and ending structure | Proposed ~30 days / ~3 hours; pacing and continuation to validate |
| Customer volume and timing | Player-paced; exact count and phase structure to tune |
| Pricing and expedition coefficients | Placeholder; balance using deterministic fixtures and playtests |
| Severity and visibility of scam consequences | Occasional and recoverable; tune frequency and clue presentation |
| Betrayal identity/trigger | Rare, conditional and a surprise; choose a specific NPC and route after establishing relationships |
| Full list of services | Core commerce first; repair/appraisal/crafting partners/assistant are expansion candidates |
| Final Godot language, target resolution and visuals | Open; data-first web prototype does not lock these choices |
| Steam pricing | Earlier research considered under $10; no final commercial commitment |

**Do not expand toward a large open world, playable combat, permanent death, extensive visual-novel routes or complex real-time store management before validating the core experience.**

### Immediate development brief

Build a small playable browser version with portable JSON data, predictable day-based simulation, a shop transaction loop, recurring adventurer advice and commissioned expedition results. Prioritize understandable cause and effect, cozy recoverability, and the pleasure of seeing a familiar adventurer improve. Use placeholders and iterate on usability and pacing before investing in final assets or Godot UI.

---

## Revision history

| Version | Changes |
|---|---|
| 0.1 | Consolidated December design discussions; established cozy/no-permanent-death rules, mentorship, commissioned progression, shop economy, world events, evil NPCs, occasional scams and rare conditional betrayal; defined web-to-Godot architectural and testing plan. |
