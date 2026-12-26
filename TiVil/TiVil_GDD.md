# Ti Vil — Game Design Document
**Version 0.2 · 2026-12-26 · Modular town and mini-game design**

## 1. High concept

Ti Vil (Little Town) is a small Haitian Creole language-learning game. The player visits a town and freely chooses from short, independently playable everyday activities: working in a shop, ordering food, delivering items, following instructions, and talking to residents.

The town is the shared home of these activities, not a simulated living society. Each mini-game has its own rules and objectives, while using a common game project, characters, environments, UI, interaction systems, and language resources.

The player is here primarily to learn Creole. Simple gameplay is enough if it makes the language useful and encourages repeated practice. If one activity becomes boring, the player can immediately switch to another.

| Attribute | Design |
| --- | --- |
| Genre | Small-town language practice / collection of casual mini-games |
| Learning language | Haitian Creole (Kreyòl Ayisyen) |
| Presentation | Compact stylized 3D environments and reusable characters; placeholder art is acceptable for early testing |
| Session length | Approximately 2–5 minutes per activity |
| Platforms | Design for phone and PC; exact engine and delivery platform remain open |
| Player fantasy | Understand people and accomplish ordinary tasks in Creole |
| Scope | One project, no complex life simulation |

## 2. Design principles

- **Learn through action:** understanding a request lets the player perform a meaningful action; not every interaction should be a translation quiz.
- **Practical language:** focus on everyday requests, objects, directions, food, numbers, preferences, greetings, and natural social exchanges.
- **Variety:** different activities practice language in different ways and are freely interchangeable. No mandatory activity sequence or grind.
- **Reuse:** build common features once; introduce new scenes and mini-game rules only when needed.
- **Gradual immersion:** bilingual labels throughout the game, optional translation assistance, and a mode that removes English.
- **Keep it small:** validate a single shop before expanding the town. The design must remain useful even if the full town is never built.

## 3. Town and navigation

The town provides geographic context and an easy way to choose an activity. Stores, homes, the restaurant, park, and other locations represent mini-games or short conversations.

For the first build, use the simplest functional hub or location selector. Inside the first activity, a compact walkable shop with a basic movement and interact control is the proposed test environment. If movement adds friction without helping comprehension, direct clicking or tapping is acceptable. Do not build a large walkable town as a prerequisite to the prototype.

The player can:
1. Enter a location and choose an available activity.
2. Play one or several short tasks.
3. Leave at any time and return to the town or activity menu.
4. Replay the same mini-game, choose a different scenario, or switch to another location.

No need to unlock the restaurant by completing the shop, or finish every task before leaving. Locations not implemented yet should not look playable.

## 4. Mini-game catalog

This is the intended expansion direction, not a commitment to build every activity for the first milestone.

| Mini-game | Location | Player actions | Primary language practice | Stage |
| --- | --- | --- | --- | --- |
| Shop orders | Mache (market) | Collect requested items and quantities; submit an order | Food, numbers, quantities, requests | First playable |
| Follow instructions | Shop or home | Take, move, place, or bring objects | Verbs, object names, spatial terms | First playable (same shop) |
| Observe and answer | Shop | Answer questions about visible objects and their state | Colors, numbers, places, questions | First playable (same shop) |
| Restaurant | Restoran | Order food or serve a customer's requested meal | Food, requests, preferences, clarification | Expansion |
| Social conversation | Park or other shared location | Listen, respond naturally, ask follow-up questions | Greetings, work, family, hobbies, daily plans | Early expansion |
| Delivery | Town/street | Identify the correct recipient or destination; deliver a package | Directions, locations, descriptions | Expansion |
| Guess the person | Any populated setting | Select a person from a description | Clothing, colors, descriptive language | Expansion |

The same shop can host several activities. A new mini-game does not necessarily need its own building, character set, or resource inventory. Conversely, scenes such as the restaurant can reuse shop mechanics and assets.

## 5. First playable environment — neighborhood shop

### Minimum content
- A small room, shelves, a counter, and a second identifiable surface such as a table.
- One reusable shopkeeper NPC.
- A basic player model or placeholder and simple movement if needed.
- A small set of recognizable objects: bread, apples, eggs, water, milk, a bag, and a few contextual props. Only add objects required by authored tasks.
- A dialogue panel, localized interaction prompts, object/quantity selection, and a confirm/submit action.
- Creole text with optional English and audio playback when recordings are available.

### Activity A — Fulfill orders

The NPC asks for some goods. The player retrieves or selects them, adjusts quantities, and submits the entire order.

Example:
> Mwen vle de pòm ak yon boutèy dlo. — I want two apples and a bottle of water.

Rules:
- The correct order contains exactly two apples and one bottle of water.
- Extra, missing, and incorrect items do not fulfill the order.
- The interface does not indicate correctness after each click.
- A valid submission completes the task. An invalid submission provides feedback, then permits correction or replay.
- Change the items and quantities between authored variants.

No currency, cashier system, stock management, economic simulation, or mandatory timer is needed.

### Activity B — Follow instructions

An NPC asks the player to manipulate an object or deliver it to a target.

Example:
> Mete liv la sou tab la. — Put the book on the table.

Rules:
- The environment contains several plausible objects and destinations.
- Evaluate the required action, object, and target against stable IDs or final object state, not the text displayed on screen.
- A wrong object or surface is unsuccessful; let the player correct the action.
- Other instructions can request taking an item, placing an item under a chair, or bringing an item to the NPC.
- Use the same interaction controller as the shop-order activity where practical.

Simple state changes are sufficient; a physics puzzle or elaborate carrying system is not required.

### Activity C — Observe and answer

An NPC asks a question about visible objects or the situation.

Examples:
- Konbyen pòm ki sou tab la? — How many apples are on the table?
- Ki kote sak la ye? — Where is the bag?
- Ki koulè chemiz la? — What color is the shirt?

Rules:
- Display a relevant scene with several plausible answers.
- The player must interpret the question and observe the environment.
- Evaluate the response after submission.
- Change object arrangements, quantities, or the question in later variants so memorizing button positions does not work.

These three activities can be developed inside the same room using the same NPC and props. Aim for approximately 20 short authored scenario variants by the end of the first milestone, but prove one task of each type before expanding content.

## 6. Example future mini-games

### Restaurant
Customers make requests about dishes, drinks, and preferences. A player serving a customer selects requested items and quantities; a player ordering food chooses an appropriate spoken or written reply. If a requested dish is unavailable, the NPC offers alternatives. Use the shared order, dialogue, and object-selection tools. No cooking simulation is required.

### Social conversation
A resident greets the player and asks about their day, work, family, or weekend. The player chooses a plausible reply, listens to a follow-up, and can ask a question in return. A dialogue can contain several valid paths to completion. Asking for clarification is a natural part of the conversation. This should not become an exam with only one acceptable wording when multiple replies are reasonable.

### Delivery
An NPC gives a destination or identifies a recipient through a description. The player chooses a destination and delivers a requested object. Success requires understanding the request rather than following a marker that reveals the answer. Keep the first delivery area small and reuse the same buildings, characters, interaction controller, and object assets.

### Guess the person
An NPC describes a resident's clothing, color, or appearance, and the player selects a matching resident. Reuse existing character models and clothing variants. Do not build a separate collection of characters for this activity.

These are examples of distinct game rules running on the same foundation. Mini-games may use different UI layouts, but their common features should not be duplicated.

## 7. Common gameplay loop

Each mini-game follows this general flow:
1. Begin one short scenario.
2. Receive an NPC question, instruction, or objective in Creole.
3. Read or listen, replay audio, and optionally request assistance.
4. Perform an action, select a response, or submit a set of items.
5. Evaluate the task using its mini-game rules.
6. Receive concise feedback, retry if needed, or complete the scenario.
7. Continue, replay, or return to the town and play a different mini-game.

No game-over state. No lives, penalties for asking for help, required speed tests, or mandatory progression. A score can be introduced later only if it serves a specific mini-game and learning need.

## 8. Comprehension, guessing, and feedback

Completing a scenario through trial and error does not demonstrate the same understanding as completing it independently.

- Track the first submitted answer separately from eventual completion.
- For multi-object tasks, evaluate complete submissions rather than revealing the answer one selection at a time.
- Use authored variants with different objects, quantities, positions, questions, and plausible distractors.
- Reuse vocabulary across different activity types; a word learned in the shop can appear in a restaurant or delivery request.
- An incorrect response is an opportunity to learn. Provide short contextual feedback after submission and let the player retry.
- Replaying the audio is not an incorrect response. Revealing English is translation assistance; record it separately.
- Do not automatically generate grammar-sensitive sentences by concatenating word fragments.
- Distinguish a factual answer with one correct target from an open social exchange with multiple reasonable replies.

For the prototype, a session summary may show attempted tasks, first-attempt independent successes, assisted attempts, retries, and audio replays. Persistent mastery ratings, adaptive scheduling, and detailed analytics are not required. A short optional review of missed vocabulary can follow a session.

## 9. Language modes and UI

The entire interface should teach useful vocabulary and support immersion, including locations, menu buttons, interaction prompts, objects, objectives, NPC dialogue, response options, feedback, and accessibility labels.

| Feature | Bilingual | Assisted | Immersion |
| --- | --- | --- | --- |
| Creole UI and text | Yes | Yes | Yes |
| English displayed automatically | Yes | No | No |
| On-demand English translation | Yes | Yes | No |
| Creole audio and replay | Yes | Yes | Yes |
| Creole subtitles when available | Yes | Yes | Yes |

Bilingual is the default for initial testing. The player can change modes while playing without losing progress. Immersion must remove English text consistently, not just NPC subtitles. Keep an accessible, recognizable settings control to restore assistance if necessary.

Listening-first practice can be added as a presentation option, allowing the player to hear a line before revealing its Creole text. It is not a separate mini-game system. Missing audio must have a clear text fallback; do not report listening proficiency from text-only tasks.

Conversation-repair options can include:
- Mwen pa konprann. — I don't understand.
- Èske ou ka repete sa? — Can you repeat that?
- Pale pi dousman, tanpri. — Speak more slowly, please.

All sample Creole wording in this GDD is draft content; confirm translations and pronunciation before treating them as instructional material.

## 10. One codebase and shared assets

The project must be a single standalone application. Mini-games are modules within it; they do not need separate executables or independent copies of the same assets.

| Shared feature | Responsibility |
| --- | --- |
| Town/activity router | Enter, exit, restart, and switch activities |
| Character library | Reusable models, appearances, compatible rigs/animations if available |
| Environment kit | Reusable room pieces, furniture, shop/restaurant fixtures and props |
| Item catalog | Stable item IDs, visual asset references, localized names, optional audio |
| Input and interactions | Movement if used, talk, select, take, place, submit |
| Dialogue and localization | Speaker lines, alternatives, localized UI, translation mode |
| Audio playback | Play local clips by ID, replay, volume, and fallback |
| Scenario data and feedback | Authored prompts, variants, task state, result summary |
| Mini-game modules | Distinct rules and objective evaluation, using common features |

Use existing Ti Vil character and environment assets where suitable; the design does not mandate creating another character set per activity. Shared assets should be referenced from one catalog rather than copied into each mini-game folder. Favor simple models and limited animation.

### Minimal module lifecycle

An activity is initialized with a scenario or variant, receives player actions, evaluates its own state, reports feedback/completion, and supports exit and reset. The hub should not need to understand the specific rules of a grocery order, a delivery, or a conversation.

For example, the order module compares submitted item quantities, the instruction module checks an object/target state, and the conversation module checks authored dialogue branches. Keep these rules separate so adding a fourth mini-game does not require rewriting the first three.

Do not create an elaborate plugin framework or generalized scripting language. Implement simple shared components for the first room, then extract reusable pieces as a second activity demonstrates the need.

## 11. Scenario and language data

Gameplay logic should reference stable content IDs rather than hard-coded translated text. A conceptual order scenario might contain:

```json
{
  "id": "shop.order.002",
  "activity": "shopOrders",
  "promptId": "dialogue.shop.two_apples_water",
  "requiredItems": { "apple": 2, "waterBottle": 1 }
}
```

A corresponding language entry may contain Creole and English text, a recording reference if available, vocabulary IDs, and provenance/review status. These are illustrative structures, not an assumption about Bonjour's existing data format.

Keep item names and UI labels separate from scenario conditions. Variants should be small authored changes that remain grammatically and logically valid.

## 12. Google translation and audio content workflow

Use the selected Google translation and Gemini TTS services as development-time content tools, not runtime game requirements.

1. Author gameplay scenarios and extract required UI strings, objectives, dialogue, and item labels.
2. Look for existing approved translations and matching recordings in the available language resources.
3. Identify missing strings and translations. Obtain drafts using the selected Google translation workflow and review language in the context of the activity.
4. Send only missing or intentionally different utterances to the audio production pipeline. Reuse identical approved recordings when voice and delivery match.
5. Use the chosen Gemini 3.8 Flash TTS workflow for new recordings, subject to successful quality verification and applicable service availability. Consistent NPC voices are preferred.
6. Validate and save the finished clips and manifests. Preserve exact text, model, voice, delivery, review status, and provenance.
7. Package the permitted localized text and audio as local game data. No translation or synthesis calls are required while playing.

Reuse the proven production pipeline where possible, including its deduplication and caching, instead of implementing another quota-sensitive recording tool for the game. If batching is used, validate individual clips and retain IDs when segmenting recordings. Do not regenerate a sound needlessly because a later local processing step failed.

A content inventory should include game-specific terminology absent from the general word bank (mission, objective, select answer, submit, return to town, replay, show translation, settings, etc.). Extract the actual strings after the UI is defined and compare them against existing data before generating new audio. Avoid paying for speculative voice lines.

Keep Google credentials outside the game and the public Git repository. Check usage rights before publicly distributing recordings or third-party resources. A development build may use reviewed local audio that is not suitable for public redistribution. No paid API calls are authorized by this design revision.

## 13. Relationship with Bonjour

Ti Vil is an independent application in the games repository. Bonjour remains separate.

- Reuse authorized existing translation, phrase, vocabulary, and audio data through a local/versioned export or import.
- Preserve relevant source IDs, provenance, review status, and licenses; inspect the actual export schema before implementing an importer.
- Keep game rules, maps, NPCs, assets, scenario definitions, and game-specific language entries in Ti Vil.
- Do not require Bonjour to be installed, running, or connected to Ti Vil.
- Do not import personal learning history by default or commit private data to a public repo.
- No changes to the Bonjour application or repository for this game-design task.

No live AI partner, speech recognition, shared database server, or automatic cross-project synchronization is required.

## 14. Development milestones

### M1 — Playable shop
- Make one small room, one reusable NPC, and a minimal set of props.
- Create one complete order scenario with correct and incorrect submissions.
- Add follow-instructions and observe/answer activities in the same room.
- Support bilingual, assisted, and immersion UI; audio replay when matching local recordings are available.
- Provide a simple activity selector, exit/restart, and first-attempt versus assisted feedback.
- Expand to approximately 20 short authored scenarios only after the three basic rules work.

Acceptance: the learner can play a five-minute session, switch among the three activities, encounter different requests, recover from mistakes, and understand what was asked without the UI revealing answers in advance. Test phone readability and desktop controls.

### M2 — Demonstrate modular reuse
- Add one additional activity or location, preferably restaurant or everyday social conversation.
- Reuse the same art catalog, dialogue/audio/localization features, input/interaction where appropriate, and scenario launch/exit flow.
- Verify that switching activities requires no reload of a separate game. Fix architectural duplication revealed by the second location.

Acceptance: a new activity is independently playable from the same town/menu without copying the shared code or assets.

### M3 — Expand only after playtesting
Add more useful everyday scenario content and locations one at a time. Delivery, conversational follow-ups, and person identification are candidates, not mandatory features. Decide which activity to add based on learning usefulness and replay interest.

## 15. Explicit exclusions

No full life simulation, simulated NPC schedules, relationship meters, hunger or energy systems, persistent economy, complex jobs, farming, crafting, combat, large map, character customization, skill trees, procedural quests, multiplayer, complex animations, speech recognition, real-time AI dialogue, or server backend is necessary for the initial design.

## 16. Playtest questions

- Does understanding Creole directly help the player perform an action?
- Can a player guess their way through a task without learning? Does the first-attempt feedback distinguish this?
- Does switching to another mini-game reduce boredom?
- Is the town helping the player choose meaningful practice, or wasting time?
- Can the same assets, UI, and game systems support another activity without duplication?
- Do words recur in different contexts?
- Is the language practical for everyday conversations?
- Can the player comfortably use Creole-only mode and restore help when needed?

## 17. Next implementation decision

Build the shop vertical slice before constructing the town or all planned mini-games. The first goal is a useful learning experience, not a complete life-sim game.

**Design decision:** one small town, multiple independent mini-games, one reusable codebase and asset library. The exact engine, final navigation presentation, and content counts are proposals to validate through the first playable test.
