// Exact card quantities from publisher data-recipe-settings, fetched 2026-11-16.
// https://www.explodingkittens.com/pages/recipes
// Counts include all survival/hazard cards. Preserve them during setup.
// Five-player hand exceptions are specified in the publisher descriptions.
export const RECIPES = {
  "mind-games": {
    "name": "Mind Games",
    "description": "Peek-heavy play with limited deck control.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 2,
          "bury": 4,
          "see_the_future_3x": 6,
          "skip": 4,
          "mark": 4,
          "draw_from_bottom": 2,
          "reverse": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4
        },
        "hand": 5,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "bury": 4,
          "see_the_future_3x": 6,
          "skip": 4,
          "mark": 4,
          "draw_from_bottom": 2,
          "reverse": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4
        },
        "hand": 5,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "bury": 4,
          "see_the_future_3x": 6,
          "skip": 4,
          "mark": 4,
          "draw_from_bottom": 2,
          "reverse": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4
        },
        "hand": 5,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 5,
          "bury": 4,
          "see_the_future_3x": 6,
          "skip": 4,
          "mark": 4,
          "draw_from_bottom": 2,
          "reverse": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4
        },
        "hand": 5,
        "defuses": 1
      }
    }
  },
  "card-hoarders": {
    "name": "Card Hoarders",
    "description": "No skips or attacks: every turn ends with a draw.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 2,
          "imploding_kitten": 1,
          "see_the_future_3x": 4,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 2,
          "shuffle": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4
        },
        "hand": 5,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 3,
          "imploding_kitten": 1,
          "see_the_future_3x": 4,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 2,
          "shuffle": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4
        },
        "hand": 5,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 4,
          "imploding_kitten": 1,
          "see_the_future_3x": 4,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 2,
          "shuffle": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4
        },
        "hand": 5,
        "defuses": 1
      }
    }
  },
  "cat-fight": {
    "name": "Cat Fight",
    "description": "A small deck built around rapid attack exchanges.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 2,
          "attack_2x": 4,
          "targeted_attack_2x": 2,
          "nope": 3,
          "alter_the_future_3x_now": 2,
          "reverse": 3
        },
        "hand": 2,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "attack_2x": 4,
          "targeted_attack_2x": 2,
          "nope": 3,
          "alter_the_future_3x_now": 2,
          "reverse": 3
        },
        "hand": 2,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "attack_2x": 4,
          "targeted_attack_2x": 2,
          "nope": 3,
          "alter_the_future_3x_now": 2,
          "reverse": 3
        },
        "hand": 2,
        "defuses": 1
      }
    }
  },
  "attack-of-the-attacks": {
    "name": "Attack Of The Attacks",
    "description": "Chain attacks and find a way out of turn debt.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 3,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "skip": 4,
          "super_skip": 2,
          "reverse": 3,
          "see_the_future_3x": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4,
          "catomic_bomb": 1
        },
        "hand": 7,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 4,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "skip": 4,
          "super_skip": 4,
          "reverse": 3,
          "see_the_future_3x": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4,
          "catomic_bomb": 1
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 5,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "skip": 4,
          "super_skip": 2,
          "reverse": 3,
          "see_the_future_3x": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4,
          "catomic_bomb": 1
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 6,
          "attack_2x": 6,
          "targeted_attack_2x": 6,
          "skip": 4,
          "super_skip": 2,
          "reverse": 3,
          "see_the_future_3x": 3,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "nope": 4,
          "catomic_bomb": 1
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "black-hole": {
    "name": "Black Hole",
    "description": "Only Imploding Kittens; no Defuses.",
    "players": {
      "3": {
        "counts": {
          "imploding_kitten": 2,
          "skip": 5,
          "nope": 4,
          "shuffle": 5,
          "alter_the_future_3x": 3,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 3,
          "reverse": 4,
          "cat_tacocat": 3,
          "cat_rainbow": 3,
          "feral_cat": 4
        },
        "hand": 7,
        "defuses": 0
      },
      "4": {
        "counts": {
          "imploding_kitten": 3,
          "skip": 5,
          "nope": 4,
          "shuffle": 5,
          "alter_the_future_3x": 3,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 3,
          "reverse": 4,
          "cat_tacocat": 3,
          "cat_rainbow": 3,
          "feral_cat": 4
        },
        "hand": 7,
        "defuses": 0
      },
      "5": {
        "counts": {
          "imploding_kitten": 4,
          "skip": 5,
          "nope": 4,
          "shuffle": 5,
          "alter_the_future_3x": 3,
          "share_the_future_3x": 4,
          "swap_top_and_bottom": 3,
          "draw_from_bottom": 3,
          "reverse": 4,
          "cat_tacocat": 3,
          "cat_rainbow": 3,
          "feral_cat": 4
        },
        "hand": 5,
        "defuses": 0
      }
    }
  },
  "danger-mode": {
    "name": "Danger Mode",
    "description": "Extra hazards create a more volatile deck.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 6,
          "defuse": 2,
          "attack_2x": 4,
          "targeted_attack_2x": 4,
          "super_skip": 1,
          "shuffle": 3,
          "reverse": 5,
          "draw_from_bottom": 2,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 6,
          "defuse": 3,
          "attack_2x": 3,
          "targeted_attack_2x": 4,
          "super_skip": 1,
          "shuffle": 3,
          "reverse": 5,
          "draw_from_bottom": 2,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 6,
          "defuse": 4,
          "attack_2x": 4,
          "targeted_attack_2x": 2,
          "super_skip": 1,
          "shuffle": 3,
          "reverse": 5,
          "draw_from_bottom": 2,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "exploding-kittens-classic-mode": {
    "name": "Exploding Kittens Classic Mode",
    "description": "A publisher-curated take on the original game.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 3,
          "nope": 3,
          "attack_2x": 2,
          "skip": 3,
          "shuffle": 2,
          "see_the_future_3x": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_beard": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 4,
          "nope": 5,
          "attack_2x": 4,
          "skip": 4,
          "shuffle": 4,
          "see_the_future_3x": 5,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 5,
          "nope": 5,
          "attack_2x": 4,
          "skip": 4,
          "shuffle": 4,
          "see_the_future_3x": 5,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 6,
          "nope": 5,
          "attack_2x": 4,
          "skip": 4,
          "shuffle": 4,
          "see_the_future_3x": 5,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "eye-for-an-eye": {
    "name": "Eye For An Eye",
    "description": "More ways to learn and rearrange the future.",
    "players": {
      "3": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 4,
          "imploding_kitten": 1,
          "see_the_future_3x": 5,
          "alter_the_future_3x": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 4,
          "mark": 4,
          "shuffle": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "attack_2x": 4,
          "skip": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 5,
          "imploding_kitten": 1,
          "see_the_future_3x": 5,
          "alter_the_future_3x": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 4,
          "mark": 4,
          "shuffle": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "attack_2x": 4,
          "skip": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 6,
          "imploding_kitten": 1,
          "see_the_future_3x": 5,
          "alter_the_future_3x": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 4,
          "mark": 4,
          "shuffle": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "attack_2x": 4,
          "skip": 4
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "lightning-kittens": {
    "name": "Lightning Kittens",
    "description": "A tiny deck and two-card starting hands.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 2,
          "skip": 4,
          "reverse": 2,
          "nope": 2
        },
        "hand": 1,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "skip": 4,
          "reverse": 2,
          "nope": 2
        },
        "hand": 1,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "skip": 4,
          "reverse": 2,
          "nope": 2
        },
        "hand": 1,
        "defuses": 1
      }
    }
  },
  "nope-sauce": {
    "name": "Nope Sauce",
    "description": "Extra Nopes for repeated cancellations and reversals.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 1,
          "defuse": 2,
          "nope": 8,
          "shuffle": 4,
          "skip": 4,
          "alter_the_future_3x_now": 2,
          "swap_top_and_bottom": 2,
          "attack_2x": 3,
          "targeted_attack_2x": 2,
          "catomic_bomb": 1,
          "bury": 3,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "reverse": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "nope": 8,
          "shuffle": 4,
          "skip": 4,
          "alter_the_future_3x_now": 2,
          "swap_top_and_bottom": 2,
          "attack_2x": 3,
          "targeted_attack_2x": 2,
          "catomic_bomb": 1,
          "bury": 3,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "reverse": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "nope": 8,
          "shuffle": 4,
          "skip": 4,
          "alter_the_future_3x_now": 2,
          "swap_top_and_bottom": 2,
          "attack_2x": 3,
          "targeted_attack_2x": 2,
          "catomic_bomb": 1,
          "bury": 3,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "reverse": 4
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 5,
          "nope": 8,
          "shuffle": 4,
          "skip": 4,
          "alter_the_future_3x_now": 2,
          "swap_top_and_bottom": 2,
          "attack_2x": 3,
          "targeted_attack_2x": 2,
          "catomic_bomb": 1,
          "bury": 3,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "reverse": 4
        },
        "hand": 5,
        "defuses": 1
      }
    }
  },
  "power-play": {
    "name": "Power Play",
    "description": "A mix of powerful attacks, protection and deck control.",
    "players": {
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 5,
          "imploding_kitten": 1,
          "streaking_kitten": 1,
          "nope": 4,
          "see_the_future_5x": 3,
          "share_the_future_3x": 4,
          "attack_2x": 4,
          "bury": 2,
          "draw_from_bottom": 2,
          "skip": 4,
          "super_skip": 2,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "garbage_collection": 2
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 6,
          "imploding_kitten": 1,
          "streaking_kitten": 1,
          "nope": 4,
          "see_the_future_5x": 3,
          "share_the_future_3x": 4,
          "attack_2x": 4,
          "bury": 2,
          "draw_from_bottom": 2,
          "skip": 4,
          "super_skip": 2,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "garbage_collection": 2
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 7,
          "imploding_kitten": 1,
          "streaking_kitten": 1,
          "nope": 4,
          "see_the_future_5x": 3,
          "share_the_future_3x": 4,
          "attack_2x": 4,
          "bury": 2,
          "draw_from_bottom": 2,
          "skip": 4,
          "super_skip": 2,
          "cat_tacocat": 4,
          "feral_cat": 6,
          "garbage_collection": 2
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "sharing-is-caring": {
    "name": "Sharing Is Caring",
    "description": "Steal, mark and exchange information.",
    "players": {
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 4,
          "mark": 4,
          "share_the_future_3x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4,
          "barking_kitten": 2
        },
        "hand": 5,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 5,
          "mark": 4,
          "share_the_future_3x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4,
          "barking_kitten": 2
        },
        "hand": 5,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 6,
          "mark": 4,
          "share_the_future_3x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "feral_cat": 4,
          "barking_kitten": 2
        },
        "hand": 5,
        "defuses": 1
      }
    }
  },
  "sticky-fingers": {
    "name": "Sticky Fingers",
    "description": "Theft with the risk of taking a hidden kitten.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "attack_2x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "mark": 4,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4,
          "feral_cat": 6
        },
        "hand": 7,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "attack_2x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "mark": 4,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4,
          "feral_cat": 6
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 5,
          "attack_2x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "mark": 4,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4,
          "feral_cat": 6
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 5,
          "defuse": 6,
          "attack_2x": 4,
          "skip": 4,
          "ill_take_that": 4,
          "mark": 4,
          "streaking_kitten": 1,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "cat_zombie": 4,
          "cat_beard": 4,
          "feral_cat": 6
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "the-purrrge": {
    "name": "The Purrrge",
    "description": "An attack-heavy recipe from SMOSH Games.",
    "players": {
      "3": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 3,
          "imploding_kitten": 1,
          "catomic_bomb": 1,
          "super_skip": 2,
          "skip": 5,
          "reverse": 5,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "personal_attack_3x": 4,
          "shuffle": 5,
          "nope": 8
        },
        "hand": 7,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 4,
          "imploding_kitten": 1,
          "catomic_bomb": 1,
          "super_skip": 2,
          "skip": 5,
          "reverse": 5,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "personal_attack_3x": 4,
          "shuffle": 5,
          "nope": 8
        },
        "hand": 7,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 5,
          "imploding_kitten": 1,
          "catomic_bomb": 1,
          "super_skip": 2,
          "skip": 5,
          "reverse": 5,
          "attack_2x": 6,
          "targeted_attack_2x": 4,
          "personal_attack_3x": 4,
          "shuffle": 5,
          "nope": 8
        },
        "hand": 7,
        "defuses": 1
      }
    }
  },
  "meowsochist": {
    "name": "Meowsochist",
    "description": "Balance extra draws against extra survival cards.",
    "players": {
      "2": {
        "counts": {
          "exploding_kitten": 2,
          "defuse": 5,
          "personal_attack_3x": 4,
          "ill_take_that": 2,
          "reverse": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 3,
          "garbage_collection": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "feral_cat": 6,
          "streaking_kitten": 1
        },
        "hand": 5,
        "defuses": 1
      },
      "3": {
        "counts": {
          "exploding_kitten": 3,
          "defuse": 6,
          "personal_attack_3x": 4,
          "ill_take_that": 2,
          "reverse": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 3,
          "garbage_collection": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "feral_cat": 6,
          "streaking_kitten": 1
        },
        "hand": 5,
        "defuses": 1
      },
      "4": {
        "counts": {
          "exploding_kitten": 4,
          "defuse": 7,
          "personal_attack_3x": 4,
          "ill_take_that": 2,
          "reverse": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 3,
          "garbage_collection": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "feral_cat": 6,
          "streaking_kitten": 1
        },
        "hand": 5,
        "defuses": 1
      },
      "5": {
        "counts": {
          "exploding_kitten": 5,
          "defuse": 8,
          "personal_attack_3x": 4,
          "ill_take_that": 2,
          "reverse": 3,
          "alter_the_future_3x_now": 2,
          "share_the_future_3x": 3,
          "garbage_collection": 2,
          "cat_tacocat": 4,
          "cat_rainbow": 4,
          "feral_cat": 6,
          "streaking_kitten": 1
        },
        "hand": 5,
        "defuses": 1
      }
    }
  }
};
