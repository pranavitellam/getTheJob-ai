# Ranking evaluation

This folder checks whether the GetTheJob ranker puts the right openings at the top, compared with simpler baselines.

| Ranker | What it uses |
|---|---|
| keyword | Share of résumé words found in the posting (what a basic job portal does) |
| tfidf | TF-IDF cosine similarity between résumé and posting |
| skills | Required and preferred skill coverage only |
| hybrid | The full GetTheJob score: skills + similarity + experience level |

Metrics: **NDCG@10** (are the best openings near the top?) and **P@5** (how many of the top 5 are labelled 2 or 3).

## 1. Save a snapshot of the jobs feed

Log in to the app, open the browser console and run:

```js
copy(JSON.stringify(await (await fetch("/api/interview/jobs", {credentials: "include"})).json()))
```

Paste into `eval/data/feed.json`. Keep this file fixed while you compare rankers, so every run sees the same jobs.

## 2. Write test profiles

Create `eval/data/labels.json` with 10–15 résumés from different fields (software, data, robotics, embedded, mechanical…). Remove names and contact details first.

```json
[{ "name": "cv-1", "level": "fresher", "resume": "plain résumé text", "labels": {} }]
```

## 3. Pick which openings to label

```
node eval/evaluate.js eval/data/feed.json eval/data/labels.json --template > eval/data/to-label.json
```

This pools the top 15 openings from every ranker for each résumé, so no ranker is judged on openings nobody looked at. Open the links and give each one a label:

- 0 — not relevant
- 1 — related but a poor fit
- 2 — good fit, would consider
- 3 — would apply today

Label without looking at which ranker suggested the opening. Copy the finished `labels` objects back into `labels.json`.

## 4. Compare

```
npm run evaluate -- eval/data/feed.json eval/data/labels.json
```

Report the table in your README or interview notes. Use it when changing weights in `src/features/intelligence/match.js`: a change is only an improvement if NDCG@10 goes up on this fixed set.

`eval/sample/` holds a tiny synthetic set that only checks the script runs. Its numbers mean nothing.
