# Ti Vil — Haitian Creole Conversation Game
**Game Design Document (GDD)**
Version 0.1 · 2026-12-24 · Design proposal, not an implemented game

## 1. High concept
Ti Vil (working title: Little Town) is a compact conversational adventure set in an illustrated Haitian town. Players select locations, listen to residents speaking Haitian Creole (Kreyòl Ayisyen), respond, and complete ordinary tasks. The town provides the feeling of exploring a world without the cost of simulating one.

The main objective is practical language comprehension and conversation, especially language that transfers to real social situations. This is a separate game project, not a modification of the Bonjour language-learning application.

| Attribute | Design |
| --- | --- |
| Genre | Casual conversational adventure / language-learning mini-games |
| Platforms | Mobile-first; desktop browser also supported |
| Session | Approximately 2–5 minutes per scenario |
| Presentation | Static illustrated town, location backgrounds, reusable portraits, accessible UI |
| Player fantasy | Explore independently and accomplish things in Creole |
| Learning target | Understand, respond to, and repair everyday conversations |
| Scope | Authored, data-driven scenarios; no living-world simulation |

## 2. Design pillars
1. **Language is how the player accomplishes things.** The player buys the right goods, responds to a friend, follows an instruction, or reaches an agreement; the objective is not simply selecting an English translation.
2. **Real-life relevance.** Prioritize greetings, introductions, questions, family, work, food, preferences, plans, listening, and conversational repair. No fantasy vocabulary or combat progression.
3. **Small, reusable game systems.** A static town map, reusable dialogue interface, and a handful of scenario formats support multiple contexts.
4. **Graduated immersion.** English assistance can be reduced as confidence improves, including complete Creole-only UI.
5. **Low-pressure practice.** Replay audio, ask for clarification, try again, and change language mode without punishment. No required timer or game-over screen.

## 3. Town navigation
The town is an interactive location menu, not a walkable environment. Each location has a static background and a list of short scenarios. Tapping a location opens its scenario selection; finishing returns to the location or town.

| Location (HT) | Location (EN) | Typical interactions | Release |
| --- | --- | --- | --- |
| Mache | Market | Ask prices, purchase goods, quantities, alternatives | MVP |
| Restoran | Restaurant | Order food, preferences, requests, small talk | MVP |
| Pak | Park | Introductions, family, work, hobbies, weekend plans | MVP |
| Lakay | Home | Family, routines, household requests | Later |
| Estasyon bis | Bus stop | Destinations, fares, directions | Later |
| Travay | Workplace | Everyday requests, scheduling, short discussions | Later |

The park is as important as the market and restaurant: social conversation must not become an afterthought. Use common phrases that could also be used in real conversations outside the game. Translations in this document are examples requiring native-speaker or qualified review before shipping.

## 4. Session and game rules
1. Choose a location and scenario.
2. Show an objective and its relevant context in the current language mode.
3. An NPC presents a spoken or written utterance.
4. The player interprets it and responds through dialogue selection, an object interaction or (later) sentence construction.
5. The NPC or scenario reacts to the player's action. The game updates explicit objective state.
6. Repeat the conversation until its objective is fulfilled or the player chooses to leave.
7. Show a brief review of missed words, phrases, repeated audio and requested assistance; allow replay or return to town.

### Completion and failure
- A scenario is completed by reaching its defined goal state, not by scoring 100% on a translation quiz.
- Incorrect responses lead to short contextual feedback and another opportunity, or branch into a recoverable conversation. They must not permanently block progress.
- Multiple natural responses may be valid; do not mark an appropriate paraphrase wrong just because it is not the preferred wording.
- If the player asks for clarification, the NPC can repeat, simplify, or rephrase the request; this is an authentic conversational action.
- No mandatory speed test, lives, currency penalty, streak loss, energy meter or hard failure.
- No need for perfect grammar to achieve a conversational goal.
- Objectives should be brief enough to finish in 2–5 minutes. Show only necessary information; keep review optional and compact.

## 5. Interaction types
### 5.1 Branching dialogue (MVP)
NPCs deliver short lines through audio and text. The player chooses a response. Choices can be valid, neutral, or lead to misunderstandings. Each has a defined consequence or next node. Use meaningful replies, not a constant correct/incorrect translation format.

Examples: greet someone, introduce yourself, answer a question, ask a follow-up, explain a preference, or decline politely. Use natural exchanges rather than isolated exam questions.

### 5.2 Select objects (MVP)
An NPC gives a request and the player taps illustrated choices. The scenario evaluates the selected item IDs and quantities.

Example: understand an order for two apples and three bananas and choose those items. The goal state is the correct order, not a translation selection. Similar mechanics support directions on a simple map, identifying a person from a description, and picking a menu item.

### 5.3 Listening-first dialogue (MVP)
Listening-first is a reusable presentation variant of dialogue and object selection, not a separate engine. An NPC speaks; depending on the language mode and settings, the player can replay, reveal subtitles, or request clarification. Keep the interaction accessible when audio cannot be played.

### 5.4 Sentence construction (post-MVP)
Form a response using word or phrase tiles. Accept reviewed alternative word orders and equivalent replies when appropriate. Do not introduce free-text grading until there is a reliable way to evaluate Creole. This is a second-stage feature after the basic scenario system is fun.

## 6. Conversation repair
Offer valid conversational responses such as:
- Mwen pa konprann. — I don't understand.
- Èske ou ka repete sa? — Can you repeat that?
- Pale pi dousman, tanpri. — Speak more slowly, please.

Where appropriate, NPCs can repeat a recording, play a separately recorded slower version, or offer a simpler authored statement. The player can continue the scenario after using these options. Record assistance as a learning signal rather than a penalty. Audio controls must remain available in all language modes.

## 7. MVP scenario catalog
| ID | Location | Objective | Gameplay | Variation |
| --- | --- | --- | --- | --- |
| market_01 | Market | Buy requested items and quantities | Dialogue + object selection | Item, number, greeting |
| market_02 | Market | Ask price and respond to unavailable stock | Branching dialogue | Price, alternatives, acceptable choices |
| restaurant_01 | Restaurant | Order a meal and drink | Dialogue + menu selection | Dishes, drinks, preferences |
| restaurant_02 | Restaurant | Make a request or politely clarify an order | Branching/listening | Requests, substitutions, misunderstandings |
| park_01 | Park | Meet someone and learn a little about them | Branching/listening | Names, work, origin, hobbies |
| park_02 | Park | Talk about plans and agree on a simple activity | Branching dialogue | Availability, preferences, time |

Examples for later expansion: a lost traveler asking for directions; a brief phone call; grocery list; appointment booking; identifying a person from a description; helping a neighbor; a casual small-talk scenario.

### Worked example — Market_01
- Objective: Achte de pòm ak twa bannann. — Buy two apples and three bananas.
- Merchant: Bonjou! Kisa ou vle achte? — Hello! What would you like to buy?
- Player chooses a plausible response or asks for clarification.
- Merchant asks player to select the goods.
- Player taps apples and bananas and enters quantities using plus/minus controls.
- Confirm: 2 apples + 3 bananas meets the objective; mismatches receive contextual feedback and can be corrected.
- Success screen confirms the task, optionally plays a review of difficult words, and offers return or replay.
- A future variation can change the requested quantity, order of items, or NPC's greeting while reusing the same UI and rules.

### Worked example — Park_01
- Goal: Introduce yourself, answer a question, and learn something about another person.
- NPC greets the player and asks a short personal question.
- Player chooses from naturally plausible greetings or introductions (illustrative data, not a real user profile).
- NPC asks about work, interests, family, or how the day is going.
- Player responds and can ask a reciprocal question.
- Completion occurs after the goal conversation has taken place, even if the player requests repetition or help.
- Variants change question order and topic. Do not require a specific memorized dialogue sequence.

## 8. Localization and immersion
The whole interface is a source of repeated language exposure: map labels, menus, buttons, item names, objectives, notifications, NPC names/roles, dialogue, result screens and accessibility/feedback labels.

| Feature | Bilingual | Assisted | Immersion (Creole only) |
| --- | --- | --- | --- |
| Creole UI and dialogue | Always | Always | Always |
| English text automatically visible | Yes | No | No |
| On-demand English hints | Yes | Yes | No |
| Creole text/subtitles | Yes | Yes | Yes |
| Creole audio/replay | Yes | Yes | Yes |

- Default to bilingual for initial testing. The player may change modes at any time without losing scenario progress.
- Immersion mode hides English translations everywhere, including UI labels, objectives, choice text, item tooltips and results.
- Keep a recognizable settings control and language-mode selection available so players can restore assistance without needing to restart.
- Listening-first practice can hide Creole subtitles until requested, independently of the selected language mode. Provide a text alternative when needed.
- Avoid exposing English via overflow, fallback strings, alt text, or validation messages in immersion mode. Prevent incomplete translation entries from reaching release.

### Example interface glossary (draft)
| Creole | English |
| --- | --- |
| Kòmanse | Start |
| Kontinye | Continue |
| Tounen | Back |
| Anviwònman | Settings |
| Èd | Help |
| Objektif | Objective |
| Eseye ankò | Try again |
| Koute ankò | Listen again |
| Chwazi yon kote | Choose a location |

## 9. Presentation and UI
- Town: one illustrated map with clear tappable location labels. Locked or future locations should not be presented as playable.
- Scenario: static location backdrop, reusable NPC portrait/name, visible objective, speech bubble or dialogue panel, replay button, and large response buttons.
- Object interaction: simple illustrated cards with localized item labels and quantity controls.
- Settings: language mode, subtitle/listening-first preference, audio volume; changes apply immediately.
- Result: objective status, a short list of words/phrases worth reviewing, replay and return actions.
- Design for phone portrait and desktop. Avoid tiny tap targets, unnecessary animation, and dense bilingual text. Reserve room for longer strings and accents; use fonts that cover Haitian Creole orthography.
- No need for character animation, lip synchronization, world traversal, terrain, or procedural levels.

## 10. Content and replay design
Reuse scenario templates, not just identical fixed conversations. A reviewed variant can change nouns, quantities, questions, prices, preferences, or greeting wording.
- Generate only from compatible authored options; avoid nonsensical combinations or broken audio references.
- Prefer fully authored recorded sentences over stitching words together into unnatural speech.
- A scenario should remain logically valid in each variant. Store the correct objective parameters for its selected variant; do not infer them by matching displayed text.
- Rotate previously difficult language into future variants where it is conversationally appropriate.
- Initial content target: 100–150 reviewed vocabulary items, with useful phrases and full sentences in addition to individual terms. This is a proposed starting target, not a required threshold before the first playable slice.

## 11. Learning record
Store progress locally; no account or backend is required for the MVP. Record scenario completion and vocabulary encounters rather than RPG stats.
Suggested signals:
- Vocabulary/phrase IDs encountered and successfully understood.
- Incorrect actions and recovered misunderstandings.
- Hint requests and audio replays.
- Listening-first and assisted completions.
- Scenario completion history and review candidates.

Assistance must not block progression. Show practical feedback such as a phrase to practice again. An optional settings action can export progress as JSON. Do not collect real conversation recordings or other personal data for this design.

## 12. Implementation architecture
Keep game logic and localization independent of rendering. Choose the simplest frontend that can support desktop and mobile input; a lightweight web implementation is a proposed first delivery route.

### Modules
- Scene router: town → location → scenario → review.
- Scenario runner: node transitions, actions, objective state, completion, variant selection.
- Localization service: stable IDs, Haitian Creole/English strings, language mode, fallback validation.
- Audio service: resolve local audio assets by ID, playback/replay, volume, accessible missing-audio behavior.
- Interaction presenters: dialogue choices, object selection, listening-first layout.
- Progress store: local history, learning signals, optional data export.
- Content validator/debug tools: start any scenario or node, change mode, force a variant, reset progress, flag missing text/audio or unreachable nodes.

### Suggested content model
Keep IDs stable and separate scenario rules from translated text. Example conceptual JSON (not an existing Bonjour schema):
```json
{
  "id": "market_01",
  "locationId": "market",
  "objectiveTextId": "market.goal.buy_fruit",
  "startNodeId": "greeting",
  "objective": {
    "type": "selectItems",
    "items": { "apple": 2, "banana": 3 }
  },
  "nodes": {
    "greeting": {
      "speakerId": "merchant",
      "lineId": "market.merchant.what_to_buy",
      "choices": [
        {
          "textId": "market.reply.want_fruit",
          "nextNodeId": "select_items"
        },
        {
          "textId": "common.repair.repeat",
          "nextNodeId": "greeting"
        }
      ]
    },
    "select_items": {
      "interaction": "itemSelection",
      "nextNodeId": "completed"
    },
    "completed": {
      "type": "completion"
    }
  }
}
```
The scenario runner permits transition to the completion node only when the objective is satisfied. An unsuccessful selection returns feedback, without invalidating the session.

A separate localized string/utterance entry could look like this:
```json
{
  "id": "market.merchant.what_to_buy",
  "ht": "Bonjou! Kisa ou vle achte?",
  "en": "Hello! What would you like to buy?",
  "audioId": null,
  "vocabularyIds": ["greeting.bonjou", "verb.achte"],
  "reviewStatus": "draft"
}
```

## 13. Bonjour integration — optional, future
Ti Vil lives in the games repository. Bonjour remains a separate application and repository. Do not modify Bonjour, require its runtime, or couple game releases to its development.

A future manual data export/import can allow Ti Vil to reuse appropriate translations, phrase IDs, vocabulary metadata, and audio references from Bonjour when authorized.
- Start with a versioned UTF-8 JSON data snapshot, not a synchronization service or shared backend.
- Inspect Bonjour's actual export/schema before building an importer. The conceptual model in section 12 is a proposal only.
- Map source IDs to stable local IDs without changing the original source data.
- Preserve language/dialect metadata, translation/review status, provenance, permitted audio, creator/license attribution, and source version where available.
- Never assume an asset can be redistributed just because it is available locally. This game repository is public; confirm publication rights before committing any imported text/audio or private learning data. Import only resources permitted for the intended use. Do not import personal learning histories by default.
- Keep game-specific dialogue, objectives, UI strings, and scenario templates inside Ti Vil.
- For missing or unverified translations or audio, flag content for review instead of inventing it, silently substituting unrelated speech, or breaking the scenario.
- Ti Vil must be playable without Bonjour installed or running.
- No Bonjour repository changes are part of this design-document task.

## 14. Audio and language quality
Audio is central to conversational practice. Prefer native-speaker or otherwise reviewed recordings for both NPC lines and model responses. TTS may be used as a clearly identified fallback only after testing Haitian Creole pronunciation and verifying the relevant license. Track provenance and review status for every imported or produced utterance. Do not treat draft or machine-translated dialogue as verified fluent Creole.

When a recording cannot be played, show a localized text alternative and an appropriate notice; listening assessments should not be counted as passed without audio. No speech recognition requirement for MVP.

## 15. MVP content budget
| Asset / content | Target |
| --- | ---: |
| Town map | 1 |
| Playable locations / backgrounds | 3 |
| Reusable NPC portraits | Up to 5 |
| Scenario templates | 6 |
| Language modes | 3 |
| Interaction formats | Dialogue, object selection, listening-first |
| Initial reviewed vocabulary | Proposed 100–150 |

Start with one market scenario and one park conversation before expanding these targets. The MVP is intentionally not a full life simulator.

## 16. Milestones and acceptance checks
### M1 — Vertical slice
- Static town navigation and one location background.
- One market scenario, English/Creole UI, objective state, item selection, feedback, result screen.
- Bilingual, assisted and immersion modes supported.
- Verify both a correct order and a recoverable mismatch on mobile and desktop.
- No external dependencies on Bonjour.

### M2 — Conversation foundation
- Add park_01 with a coherent two-or-more-exchange conversation and recoverable branches.
- Audio/replay for reviewed example lines, listening-first mode, and clarification choices.
- Verify several appropriate conversational responses, English hint behavior, and no leaked English in immersion mode.
- Confirm scenario runner is reusable by configuration and missing content is detected.

### M3 — Small complete game
- Add restaurant and remaining MVP scenarios.
- Multiple reviewed variants for each template, local progress and brief review.
- Validate all links, objective states, translated UI, audio availability, and mobile readability.
- Verify all scenarios have an exit path, recovery path, and reachable completion.

### M4 — Optional expansion
- More authored casual conversations and everyday scenarios.
- Import permitted, reviewed Bonjour vocabulary/utterance data through a versioned snapshot when suitable.
- Decide whether sentence construction adds value before implementing it.

## 17. Explicit exclusions
No life-simulation economy, relationship meters, needs systems, NPC schedules, day/night cycle, character movement, avatar customization, combat, fantasy quests, procedural world generation, mandatory timers, online multiplayer, real-time AI-generated conversations, speech recognition, custom account backend, or complex animation in the MVP.

## 18. Playtest questions and design decisions
- Does the town provide a sense of place without becoming extra navigation work?
- Is the player accomplishing meaningful tasks, or merely taking vocabulary quizzes with different backgrounds?
- Are casual conversations enjoyable and varied enough to replay?
- Can a learner switch to Creole-only mode and recover when stuck?
- Are language mistakes recoverable without misleading feedback?
- Are objectives, replies and pronunciation suitable for real conversations?
- Can a new scenario be added through data rather than new game-specific code?

Treat the working title, browser implementation, content targets and milestone structure as proposals. Retain the agreed priorities: very small scope, static interactive town, practical conversations, bilingual labels throughout the UI with optional English removal, and separation from Bonjour.

## 19. Next implementation task
Build M1 as a playable proof of concept, not the entire town. Validate the loop and language-switching UI before producing six scenarios or a large translation library. This GDD is a design artifact only; no source files or translations are imported from Bonjour.
