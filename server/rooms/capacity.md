# How many people one server carries

One process does all the work, on one processor core. Measured once on an Apple M2 with everything on the same computer, so with no real network, small steps of about 300 bytes, and projects of 50 KB:

| Rooms × people, steps each | Step delay: middle, 95 in 100 under | Processor | Memory |
|---|---|---|---|
| 200 × 5, 2 a second | 0.5 ms, 6 ms | 20% of a core | 220 MB |
| 500 × 5, 2 a second | 1.2 ms, 10 ms | 47% of a core | 324 MB |

So one process carries the default 500 rooms with room to spare, when nobody's pointer moves. The delay includes sending again after `behind`. A step is made into event text once, and its cost depends only on the people in its own room. Big steps, projects and files cost more: the memory settings in the [README](README.md) are the most they may keep.

Places cost more, since each is a call of its own. Measured once for 50 seconds with everyone's pointer moving all the time, a place every 120 ms each, while other work kept the computer busy:

| Rooms × people, steps each | Places taken in | Step delay: middle, 95 in 100 under | Place delay: middle, 95 in 100 under | Processor | Memory |
|---|---|---|---|---|---|
| 100 × 5, 2 a second | 4,090 a second | 0.5 ms, 12 ms | 53 ms, 99 ms | 37% of a core | 232 MB |

No step was lost and no call was refused. The place delay is mostly the 100 ms of gathering. More rooms than this with moving pointers were not measured. If the cost grows evenly, about 270 such rooms would fill the core, so 500 rooms where everyone moves all the time would be too many for one process.

Each open stream is one open file for the system. For thousands of people, raise its limit before starting the server, like `ulimit -n 20000`.

To run more than one process, all calls for one room must reach the same process, since each keeps its own rooms. The room's code is in the path of every call but the first, so a proxy could choose the process by it. Making a room is the hard part: the server picks the code, so the proxy can't know it yet. Nothing here does this today.
