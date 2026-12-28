// A deterministic sparring partner. A missed response triggers a repair round.
extern "C" int rival_move(int round, int consecutive_correct, int misses) {
    if (misses > 0) {
        return 3;
    }
    if (consecutive_correct >= 2) {
        return 2;
    }
    const int sequence[] = {0, 1, 0, 2};
    return sequence[(round > 0 ? round : 0) % 4];
}

// Streaks raise the challenge. Repeated misses make the next prompt easier.
extern "C" int rival_tier(int hero_level, int consecutive_correct, int misses) {
    int tier = hero_level > 1 ? 1 + (hero_level - 1) / 2 : 1;
    if (tier > 5) {
        tier = 5;
    }
    if (misses >= 2) {
        --tier;
    } else if (consecutive_correct >= 3) {
        ++tier;
    }
    if (tier < 1) {
        return 1;
    }
    return tier > 5 ? 5 : tier;
}
