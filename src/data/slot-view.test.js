import { vi } from "vitest";
import { DEFAULT_CONF, isCleanSlotPath, reduceCollapseOnConf, slotViewAdd, slotViewFilter, slotViewFilterSelection, slotViewPicker, transPathToConf, slotHasImpreciseIcon, daySlotIdsHiddenByFusion, fusedDayLabel, LINE_FAMILY_CHOICES, lineFamilyChoice } from "./slot-view";
import { getSlotsForRow, getHourSlotsForRow } from "./slot-view";
import { getSlotIdLevel } from "./slot-id";

vi.useFakeTimers()
vi.setSystemTime(new Date('2023-12-20')) // mercredi

const defaultConf = {
   collapse: [
      "this_month next_week",
      "this_month following_week",
      "next_month"
   ],
   remove: [],
   levelMin: null,
   levelMaxIncluded: null
}

test('empty conf', () => {
   const conf = {
      collapse: [],
      remove: [],
      levelMin: null,
      levelMaxIncluded: null
   }
   const expected = [
      {
         "id": "this_month",
         "path": "this_month",
         "inner": [
            {
               "id": "this_week",
               "path": "this_month this_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "this_month this_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "this_month this_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "this_month this_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "this_month this_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "this_month this_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            },
            {
               "id": "next_week",
               "path": "this_month next_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "this_month next_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month next_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month next_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "this_month next_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month next_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month next_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "this_month next_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month next_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month next_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "this_month next_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month next_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month next_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "this_month next_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month next_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month next_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            },
            {
               "id": "following_week",
               "path": "this_month following_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "this_month following_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month following_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month following_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "this_month following_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month following_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month following_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "this_month following_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month following_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month following_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "this_month following_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month following_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month following_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "this_month following_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month following_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month following_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            }
         ]
      },
      {
         "id": "next_month",
         "path": "next_month",
         "inner": [
            {
               "id": "this_week",
               "path": "next_month this_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "next_month this_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month this_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month this_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "next_month this_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month this_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month this_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "next_month this_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month this_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month this_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "next_month this_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month this_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month this_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "next_month this_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month this_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month this_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            },
            {
               "id": "next_week",
               "path": "next_month next_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "next_month next_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month next_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month next_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "next_month next_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month next_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month next_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "next_month next_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month next_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month next_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "next_month next_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month next_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month next_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "next_month next_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month next_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month next_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            },
            {
               "id": "following_week",
               "path": "next_month following_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "next_month following_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month following_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month following_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "next_month following_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month following_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month following_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "next_month following_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month following_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month following_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "next_month following_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month following_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month following_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "next_month following_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "next_month following_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "next_month following_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            }
         ]
      }
   ]
   const result = slotViewFilter(conf)
   expect(result).toEqual(expected)
});

test('collapse', () => {
   const conf = {
      collapse: [
         "this_month next_week",
         "this_month following_week",
         "next_month"
      ],
      remove: [],
      levelMin: null,
      levelMaxIncluded: null
   }
   const expected = [
      {
         "id": "this_month",
         "path": "this_month",
         "inner": [
            {
               "id": "this_week",
               "path": "this_month this_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "this_month this_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "this_month this_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "this_month this_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "this_month this_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "this_month this_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            },
            {
               "closed": true,
               "id": "next_week",
               "path": "this_month next_week",
               "inner": []
            },
            {
               "closed": true,
               "id": "following_week",
               "path": "this_month following_week",
               "inner": []
            }
         ]
      },
      {
         "closed": true,
         "id": "next_month",
         "path": "next_month",
         "inner": []
      }
   ]
   const result = slotViewFilter(conf)
   expect(result).toEqual(expected)
});

test('remove', () => {
   const expected = [
      {
         "id": "this_month",
         "path": "this_month",
         "inner": [
            {
               "id": "this_week",
               "path": "this_month this_week",
               "inner": [
                  {
                     "id": "lundi",
                     "path": "this_month this_week lundi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week lundi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week lundi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mardi",
                     "path": "this_month this_week mardi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mardi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mardi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "mercredi",
                     "path": "this_month this_week mercredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week mercredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week mercredi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "jeudi",
                     "path": "this_month this_week jeudi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week jeudi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week jeudi aprem",
                           "inner": []
                        }
                     ]
                  },
                  {
                     "id": "vendredi",
                     "path": "this_month this_week vendredi",
                     "inner": [
                        {
                           "id": "matin",
                           "path": "this_month this_week vendredi matin",
                           "inner": []
                        },
                        {
                           "id": "aprem",
                           "path": "this_month this_week vendredi aprem",
                           "inner": []
                        }
                     ]
                  }
               ]
            }
         ]
      }
   ]
   const conf = {
      collapse: [],
      remove: [
         "this_month next_week",
         "this_month following_week",
         "next_month"
      ],
      levelMin: null,
      levelMaxIncluded: null
   }
   const result = slotViewFilter(conf)
   expect(result).toEqual(expected)
})

test('level filter max', () => {
   const expected = [
      {
         "id": "this_month",
         "path": "this_month",
         "inner": [
            {
               "id": "this_week",
               "path": "this_month this_week",
               "inner": [
                  {
                     "closed": true,
                     "id": "lundi",
                     "path": "this_month this_week lundi",
                     "inner": []
                  },
                  {
                     "closed": true,
                     "id": "mardi",
                     "path": "this_month this_week mardi",
                     "inner": []
                  },
                  {
                     "closed": true,
                     "id": "mercredi",
                     "path": "this_month this_week mercredi",
                     "inner": []
                  },
                  {
                     "closed": true,
                     "id": "jeudi",
                     "path": "this_month this_week jeudi",
                     "inner": []
                  },
                  {
                     "closed": true,
                     "id": "vendredi",
                     "path": "this_month this_week vendredi",
                     "inner": []
                  }
               ]
            }
         ]
      }
   ]
   const conf = {
      collapse: [],
      remove: ['this_month next_week', 'this_month following_week', 'next_month'],
      levelMin: null,
      levelMaxIncluded: 3
   }
   const result = slotViewFilter(conf)
   expect(result).toEqual(expected)
})

test('levelMaxIncluded: 2 - les slots semaine ont inner vide (bubble up vers le niveau visible le plus profond)', () => {
   const conf = { collapse: [], remove: [], levelMin: null, levelMaxIncluded: 2 }
   const result = slotViewFilter(conf)
   const thisMonth = result.find(s => s.id === 'this_month')
   thisMonth.inner.forEach(weekSlot => {
      expect(weekSlot.inner).toEqual([])
   })
})

test('level filter min', () => {
   const conf = {
      collapse: [],
      remove: ['this_month next_week', 'this_month following_week', 'next_month'],
      levelMin: 3,
      levelMaxIncluded: null
   }
   const expected = [
      {
         "id": "lundi",
         "path": "this_month this_week lundi",
         "inner": [
            {
               "id": "matin",
               "path": "this_month this_week lundi matin",
               "inner": []
            },
            {
               "id": "aprem",
               "path": "this_month this_week lundi aprem",
               "inner": []
            }
         ]
      },
      {
         "id": "mardi",
         "path": "this_month this_week mardi",
         "inner": [
            {
               "id": "matin",
               "path": "this_month this_week mardi matin",
               "inner": []
            },
            {
               "id": "aprem",
               "path": "this_month this_week mardi aprem",
               "inner": []
            }
         ]
      },
      {
         "id": "mercredi",
         "path": "this_month this_week mercredi",
         "inner": [
            {
               "id": "matin",
               "path": "this_month this_week mercredi matin",
               "inner": []
            },
            {
               "id": "aprem",
               "path": "this_month this_week mercredi aprem",
               "inner": []
            }
         ]
      },
      {
         "id": "jeudi",
         "path": "this_month this_week jeudi",
         "inner": [
            {
               "id": "matin",
               "path": "this_month this_week jeudi matin",
               "inner": []
            },
            {
               "id": "aprem",
               "path": "this_month this_week jeudi aprem",
               "inner": []
            }
         ]
      },
      {
         "id": "vendredi",
         "path": "this_month this_week vendredi",
         "inner": [
            {
               "id": "matin",
               "path": "this_month this_week vendredi matin",
               "inner": []
            },
            {
               "id": "aprem",
               "path": "this_month this_week vendredi aprem",
               "inner": []
            }
         ]
      }
   ]
   const result = slotViewFilter(conf)
   expect(result).toEqual(expected)
})

describe('add', () => {
   test('empty', () => {
      const given = []
      const expected = [
         {
            "id": "this_month",
            "path": "this_month",
            "inner": []
         }
      ]
      const result = slotViewAdd(given, ["this_month"])
      expect(result).toEqual(expected)
   });
   test('path null', () => {
      const given = []
      const expected = []
      const result = slotViewAdd(given, null)
      expect(result).toEqual(expected)
   });
   describe('at level 1', () => {
      test("have one item", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": []
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": []
            }
         ]
         const result = slotViewAdd(given, ["this_month"])
         expect(result).toEqual(expected)
      })
      test("have two items", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": []
            },
            {
               "id": "next_month",
               "path": "next_month",
               "inner": []
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               }]
            },
            {
               "id": "next_month",
               "path": "next_month",
               "inner": []
            }
         ]
         const result = slotViewAdd(given, ["this_month", "this_week"])
         expect(result).toEqual(expected)
      })
      test("don't have", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": []
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": []
            },
            {
               "id": "next_month",
               "path": "next_month",
               "inner": []
            }
         ]
         const result = slotViewAdd(given, ["next_month"])
         expect(result).toEqual(expected)
      })
   });
   describe('at level 2, one child', () => {
      test("don't have", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               }]
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               },
               {
                  "id": "next_week",
                  "path": "this_month next_week",
                  "inner": []
               }]
            }
         ]
         const result = slotViewAdd(given, ["this_month", "next_week"])
         expect(result).toEqual(expected)
      })

      test("have one item", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               }]
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               }]
            }
         ]
         const result = slotViewAdd(given, ["this_month", "this_week"])
         expect(result).toEqual(expected)
      })
      test("have two items", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               },
               {
                  "id": "next_week",
                  "path": "this_month next_week",
                  "inner": []
               }]
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               },
               {
                  "id": "next_week",
                  "path": "this_month next_week",
                  "inner": []
               }]
            }
         ]
         const result = slotViewAdd(given, ["this_month", "this_week"])
         expect(result).toEqual(expected)
      })
      test("don't have two items", () => {
         const given = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               },
               {
                  "id": "next_week",
                  "path": "this_month next_week",
                  "inner": []
               }]
            }
         ]
         const expected = [
            {
               "id": "this_month",
               "path": "this_month",
               "inner": [{
                  "id": "this_week",
                  "path": "this_month this_week",
                  "inner": []
               },
               {
                  "id": "next_week",
                  "path": "this_month next_week",
                  "inner": []
               },
               {
                  "id": "following_week",
                  "path": "this_month following_week",
                  "inner": []
               }]
            }
         ]
         const result = slotViewAdd(given, ["this_month", "following_week"])
         expect(result).toEqual(expected)
      })
   });
   test("level 3", () => {
      const given = [
         {
            id: "this_month",
            inner: [
               {
                  id: "this_week",
                  inner: [],
                  path: "this_month this_week",
               },
               {
                  id: "next_week",
                  inner: [],
                  path: "this_month next_week",
               },
               {
                  id: "following_week",
                  inner: [],
                  path: "this_month following_week",
               },
            ],
            path: "this_month",
         },
         {
            id: "next_month",
            inner: [],
            path: "next_month",
         },
      ]
      const expected = [
         {
            id: "this_month",
            inner: [
               {
                  id: "this_week",
                  inner: [{
                     id: "mardi",
                     inner: [],
                     path: "this_month this_week mardi",
                  }],
                  path: "this_month this_week",
               },
               {
                  id: "next_week",
                  inner: [],
                  path: "this_month next_week",
               },
               {
                  id: "following_week",
                  inner: [],
                  path: "this_month following_week",
               },
            ],
            path: "this_month",
         },
         {
            id: "next_month",
            inner: [],
            path: "next_month",
         },
      ]
      const result = slotViewAdd(given, ["this_month", "this_week", "mardi"])
      expect(result).toEqual(expected)
   })
   test('add two levels', () => {
      const given = [
         {
            id: "this_month",
            path: "this_month",
            inner: []
         }
      ]
      const expected = [
         {
            id: "this_month",
            path: "this_month",
            inner: []
         },
         {
            id: "next_month",
            path: "next_month",
            inner: [{
               id: "this_week",
               path: "next_month this_week",
               inner: [{
                  id: "mardi",
                  path: "next_month this_week mardi",
                  inner: []
               }]
            }]
         }
      ]
      const result = slotViewAdd(given, ["next_month", "this_week", "mardi"])
      expect(result).toEqual(expected)
   });
});

describe('isCleanSlotPath', () => {
   test('chemin valide simple', () => {
      expect(isCleanSlotPath(['this_month'])).toBe(true)
      expect(isCleanSlotPath(['this_month', 'this_week'])).toBe(true)
      expect(isCleanSlotPath(['this_month', 'this_week', 'lundi'])).toBe(true)
   })

   test('chemin valide avec offset', () => {
      expect(isCleanSlotPath(['this_month', 'following_week + 1'])).toBe(true)
      expect(isCleanSlotPath(['next_month', 'following_week + 2'])).toBe(true)
   })

   test('rejet : keyword every', () => {
      expect(isCleanSlotPath(['every', '1', 'this_month', 'this_week'])).toBe(false)
   })

   test('rejet : nombre pur', () => {
      expect(isCleanSlotPath(['1', 'this_month'])).toBe(false)
   })

   test('rejet : séparateur multi-slot |', () => {
      expect(isCleanSlotPath(['this_month', 'this_week', '|', 'this_month', 'next_week'])).toBe(false)
   })

   test('rejet : deux slots de même niveau (this_month, next_month)', () => {
      expect(isCleanSlotPath(['this_month', 'next_month'])).toBe(false)
   })

   test('rejet : null ou vide', () => {
      expect(isCleanSlotPath(null)).toBe(false)
      expect(isCleanSlotPath([])).toBe(false)
   })
})

describe('slots offset (following_week + N) — bug: nœud absent dans la vue', () => {
   test('slotViewFilterSelection injecte following_week (sans offset) dans l\'arbre tree', () => {
      const result = slotViewFilterSelection(defaultConf, [['this_month', 'following_week']])
      const thisMonth = result.find(s => s.id === 'this_month')
      const node = thisMonth.inner.find(s => s.id === 'following_week')
      expect(node).toBeDefined()
      expect(node.path).toBe('this_month following_week')
   })

   test('slotViewFilter avec defaultConf ne produit pas de nœud following_week + 1 — une tâche avec ce slot remonte vers this_month', () => {
      const result = slotViewFilter(defaultConf)
      const thisMonth = result.find(s => s.id === 'this_month')
      expect(thisMonth.inner.some(s => s.id === 'following_week + 1')).toBe(false)
   })

   test('slotViewFilterSelection injecte following_week + 1 dans l\'arbre — la mécanique existe mais n\'est pas utilisée dans la vue', () => {
      const result = slotViewFilterSelection(defaultConf, [['this_month', 'following_week + 1']])
      const thisMonth = result.find(s => s.id === 'this_month')
      const node = thisMonth.inner.find(s => s.id === 'following_week + 1')
      expect(node).toBeDefined()
      expect(node.path).toBe('this_month following_week + 1')
   })

   test('slotViewFilterSelection injecte plusieurs offsets simultanément', () => {
      const result = slotViewFilterSelection(defaultConf, [
         ['this_month', 'following_week + 1'],
         ['this_month', 'following_week + 2'],
      ])
      const thisMonth = result.find(s => s.id === 'this_month')
      const ids = thisMonth.inner.map(s => s.id)
      expect(ids).toContain('following_week + 1')
      expect(ids).toContain('following_week + 2')
   })
})

describe('create slotView with selection', () => {
   test('nominal - collapse et chemin sélectionné', () => {
      const givenConf = { collapse: [ "next_month" ], remove: [], levelMin: null, levelMaxIncluded: 2 }
      const givenPaths = [["this_month", "next_week", "mardi"]]
      const result = slotViewFilterSelection(givenConf, givenPaths)
      // next_month est collapsé
      const nextMonth = result.find(s => s.id === 'next_month')
      expect(nextMonth.inner).toEqual([])
      // le chemin sélectionné est présent
      const thisMonth = result.find(s => s.id === 'this_month')
      const nextWeek = thisMonth.inner.find(s => s.id === 'next_week')
      expect(nextWeek.inner.some(s => s.id === 'mardi')).toBe(true)
   });

   test('selection level 1 - collapse respecté', () => {
      const givenConf = { collapse: [ "next_month" ], remove: [], levelMin: null, levelMaxIncluded: 2 }
      const givenPaths = [["this_month"]]
      const result = slotViewFilterSelection(givenConf, givenPaths)
      expect(result.find(s => s.id === 'this_month')).toBeDefined()
      expect(result.find(s => s.id === 'next_month').inner).toEqual([])
   })

   test('levelMaxIncluded: 2 — les nœuds de niveau 3+ sont exclus', () => {
      const givenConf = { collapse: [], remove: [], levelMin: null, levelMaxIncluded: 2 }
      const result = slotViewFilterSelection(givenConf, [])
      const thisMonth = result.find(s => s.id === 'this_month')
      const thisWeek = thisMonth.inner.find(s => s.id === 'this_week')
      expect(thisWeek.inner.length).toBe(0)
   })
});


describe('reduceCollapseOnConf', () => {
   test('empty', () => {
      const givenConf = { collapse:[] }
      const givenPath = "this_month this_week vendredi"
      const expectedConf = { collapse: ["this_month this_week day"] }
      const result = reduceCollapseOnConf(givenConf, givenPath)
      expect(result).toEqual(expectedConf)
   });
   test('add shorter', () => {
      const givenConf = { collapse: ["this_month this_week vendredi"] }
      const givenPath = "this_month this_week"
      const expectedConf = { collapse: ["this_month this_week vendredi", "this_month this_week"] }
      const result = reduceCollapseOnConf(givenConf, givenPath)
      expect(result).toEqual(expectedConf)
   });
   test('add longer', () => {
      const givenConf = { collapse: ["this_month this_week"] }
      const givenPath = "this_month this_week vendredi"
      const expectedConf = { collapse: ["this_month this_week", "this_month this_week day"] }
      const result = reduceCollapseOnConf(givenConf, givenPath)
      expect(result).toEqual(expectedConf)
   })
   test("remove", () => {
      const givenConf = { collapse: ["this_month this_week"] }
      const givenPath = "this_month this_week"
      const expectedConf = { collapse: [] }
      const result = reduceCollapseOnConf(givenConf, givenPath)
      expect(result).toEqual(expectedConf)
   })
   test('aprem', () => {
      const givenConf = { collapse:[] }
      const givenPath = "this_month this_week vendredi aprem"
      const expectedConf = { collapse: ["this_month this_week day"] }
      const result = reduceCollapseOnConf(givenConf, givenPath)
      expect(result).toEqual(expectedConf)
   });
   describe('transPathToConf', () => {
      test('month', () => {
         const given = "this_month"
         const expected = "this_month"
         const result = transPathToConf(given)
         expect(result).toEqual(expected)
      });
      test('week', () => {
         const given = "this_month this_week"
         const expected = "this_month this_week"
         const result = transPathToConf(given)
         expect(result).toEqual(expected)
      })
      test('day', () => {
         const given = "this_month this_week vendredi"
         const expected = "this_month this_week day"
         const result = transPathToConf(given)
         expect(result).toEqual(expected)
      })
      test('aprem', () => {
         const given = "this_month this_week vendredi aprem"
         const expected = "this_month this_week day"
         const result = transPathToConf(given)
         expect(result).toEqual(expected)
      })
   });
});

describe('getSlotsForRow', () => {
   test('mardi mercredi jeudi ', () => {
      const given = [
         {
            "id": "mardi",
            "path": "this_month this_week mardi",
            "inner": [],
         },{
            "id": "mercredi",
            "path": "this_month this_week mercredi",
            "inner": [],
         },
         {
            "id": "jeudi",
            "path": "this_month this_week jeudi",
            "inner": [],
         }
      ];
      const expected = [
         {
            "id": "mardi",
            "path": "this_month this_week mardi",
            "inner": [],
         },{
            "id": "mercredi",
            "path": "this_month this_week mercredi",
            "inner": [],
         },
         [{
            "id": "jeudi",
            "path": "this_month this_week jeudi",
            "inner": [],
         }]
      ];
      const result = getSlotsForRow(given);
      expect(result).toEqual(expected);
   });
    test('mercredi jeudi ', () => {
        const given = [
            {
                "id": "mercredi",
                "path": "this_month this_week mercredi",
                "inner": [],
            },
            {
                "id": "jeudi",
                "path": "this_month this_week jeudi",
                "inner": [],
            }
        ];
        const expected = [
            null,
            {
                "id": "mercredi",
                "path": "this_month this_week mercredi",
                "inner": [],
            },
            [{
                "id": "jeudi",
                "path": "this_month this_week jeudi",
                "inner": [],
            }]
        ];
        const result = getSlotsForRow(given);
        expect(result).toEqual(expected);
   });
    test('mardi mercredi ', () => {
        const given = [
            {
                "id": "mardi",
                "path": "this_month this_week mardi",
                "inner": [],
            }, {
                "id": "mercredi",
                "path": "this_month this_week mercredi",
                "inner": [],
            }
        ];
        const expected = [
            {
                "id": "mardi",
                "path": "this_month this_week mardi",
                "inner": [],
            }, {
                "id": "mercredi",
                "path": "this_month this_week mercredi",
                "inner": [],
            },
            []
        ];
        const result = getSlotsForRow(given);
        expect(result).toEqual(expected);
    });
});

describe('getHourSlotsForRow', () => {
    const matin = { id: 'matin', path: 'today matin', inner: [] };
    const aprem = { id: 'aprem', path: 'today aprem', inner: [] };
    const dayNode = { id: 'today', path: 'today', inner: [matin, aprem] };

    afterEach(() => vi.setSystemTime(new Date('2023-12-20'))); // restaure 00:00 (matin)

    test('heure courante = matin : matin en Present, aprem en Future', () => {
        const result = getHourSlotsForRow(dayNode);
        expect(result).toEqual([null, matin, aprem]);
    });

    test('heure courante = aprem : matin en Past, aprem en Present', () => {
        vi.setSystemTime(new Date('2023-12-20T14:00:00'));
        const result = getHourSlotsForRow(dayNode);
        expect(result).toEqual([matin, aprem, null]);
    });

    test('jour sans inner (Past/Future stripped) : rien à répartir', () => {
        const result = getHourSlotsForRow({ id: 'lundi', path: 'this_month this_week lundi', inner: [] });
        expect(result).toEqual([null, null, null]);
    });

    test('jour null : rien à répartir', () => {
        const result = getHourSlotsForRow(null);
        expect(result).toEqual([null, null, null]);
    });
});

describe('slotHasImpreciseIcon', () => {
    // date mockée : mercredi 2023-12-20 → this_month = 'this_month', this_week = 'this_week'
    test('this_month (niveau 1) → true', () => {
        expect(slotHasImpreciseIcon('this_month', 1)).toBe(true)
    })
    test('this_month this_week (niveau 2) → true', () => {
        expect(slotHasImpreciseIcon('this_month this_week', 2)).toBe(true)
    })
    test('this_month this_week mercredi (niveau 3) → true', () => {
        expect(slotHasImpreciseIcon('this_month this_week mercredi', 3)).toBe(true)
    })
    test('this_month this_week mercredi matin (niveau 4, heure) → false', () => {
        expect(slotHasImpreciseIcon('this_month this_week mercredi matin', 4)).toBe(false)
    })
    test('this_month next_week (niveau 2, hors this_week) → false', () => {
        expect(slotHasImpreciseIcon('this_month next_week', 2)).toBe(false)
    })
    test('next_month (niveau 1, hors this_month) → false', () => {
        expect(slotHasImpreciseIcon('next_month', 1)).toBe(false)
    })
    test('next_month following_week (niveau 2) → false', () => {
        expect(slotHasImpreciseIcon('next_month following_week', 2)).toBe(false)
    })
});

describe('slotViewPicker — fusion today (catalogue du filtre)', () => {
    const findWeek = (roots, id) => roots.find(s => s.id === 'this_month').inner.find(s => s.id === id);

    test('today mercredi : today/tomorrow prennent la place de mercredi/jeudi (ordre du calendrier)', () => {
        const thisWeek = findWeek(slotViewPicker(DEFAULT_CONF, 'mercredi'), 'this_week');
        expect(thisWeek.inner.map(s => s.id)).toEqual(['lundi', 'mardi', 'today', 'tomorrow', 'vendredi']);
        expect(thisWeek.inner.find(s => s.id === 'today').path).toBe('today');
    });

    test('vendredi (table partielle) : today à la place de vendredi, tomorrow (samedi, sans équivalent) en fin de semaine', () => {
        const thisWeek = findWeek(slotViewPicker(DEFAULT_CONF, 'vendredi'), 'this_week');
        expect(thisWeek.inner.map(s => s.id)).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'today', 'tomorrow']);
    });

    test('next_week garde tous ses weekdays', () => {
        const conf = { ...DEFAULT_CONF, collapse: [] };
        const nextWeek = findWeek(slotViewPicker(conf, 'mercredi'), 'next_week');
        expect(nextWeek.inner.map(s => s.id)).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
    });

    test('table vide ou absente (fusion désactivée, week-end) : catalogue inchangé', () => {
        expect(slotViewPicker(DEFAULT_CONF, {})).toEqual(slotViewPicker(DEFAULT_CONF));
    });
});

describe('slotViewPicker — injecte les ancres relatifPresent sous this_week', () => {
    const findThisWeek = (roots) =>
        roots.find(s => s.id === 'this_month').inner.find(s => s.id === 'this_week');

    test('this_week contient today/tomorrow en tête, devant les weekdays', () => {
        const thisWeek = findThisWeek(slotViewPicker(DEFAULT_CONF));
        expect(thisWeek.inner.map(s => s.id)).toEqual(
            ['today', 'tomorrow', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']
        );
    });

    test('today porte un path standalone avec ses créneaux matin/aprem', () => {
        const thisWeek = findThisWeek(slotViewPicker(DEFAULT_CONF));
        const today = thisWeek.inner.find(s => s.id === 'today');
        expect(today.path).toBe('today');
        expect(today.inner).toEqual([
            { id: 'matin', path: 'today matin', inner: [] },
            { id: 'aprem', path: 'today aprem', inner: [] },
        ]);
        const tomorrow = thisWeek.inner.find(s => s.id === 'tomorrow');
        expect(tomorrow.path).toBe('tomorrow');
        expect(tomorrow.inner).toEqual([
            { id: 'matin', path: 'tomorrow matin', inner: [] },
            { id: 'aprem', path: 'tomorrow aprem', inner: [] },
        ]);
    });

    test('les weekdays conservent leurs paths absolus', () => {
        const thisWeek = findThisWeek(slotViewPicker(DEFAULT_CONF));
        expect(thisWeek.inner.find(s => s.id === 'lundi').path).toBe('this_month this_week lundi');
    });
});

describe('daySlotIdsHiddenByFusion — cases retirées par la fusion today (étapes 3-4)', () => {
    const WED = 'mercredi';
    test('rollingDays conservée : retire les weekdays équivalents', () => {
        expect(daySlotIdsHiddenByFusion(WED, 'rollingDays')).toEqual(['mardi', 'mercredi', 'jeudi']);
    });
    test('weekDays conservée : retire les jours roulants équivalents', () => {
        expect(daySlotIdsHiddenByFusion(WED, 'weekDays')).toEqual(['today - 1', 'today', 'tomorrow']);
    });
    test('vendredi (table partielle) : seul le jour couvert est retiré', () => {
        expect(daySlotIdsHiddenByFusion('vendredi', 'rollingDays')).toEqual(['jeudi', 'vendredi']);
        expect(daySlotIdsHiddenByFusion('vendredi', 'weekDays')).toEqual(['today - 1', 'today']);
    });
    test('table vide ou absente : rien n\'est retiré', () => {
        expect(daySlotIdsHiddenByFusion({}, 'rollingDays')).toEqual([]);
        expect(daySlotIdsHiddenByFusion(undefined, 'weekDays')).toEqual([]);
    });
});

describe('DEFAULT_CONF — fusion today (étape 5)', () => {
    test('fusion activée par défaut', () => {
        expect(DEFAULT_CONF.mergeToday).toBe(true);
    });
});

describe('fusedDayLabel — titre des cases jour fusionnées (étape 5 bis)', () => {
    const EQ = 'mercredi';
    test('case de la liste (today / tomorrow)', () => {
        expect(fusedDayLabel({ id: 'today', path: 'today' }, EQ)).toBe('today/mercredi');
        expect(fusedDayLabel({ id: 'tomorrow', path: 'tomorrow' }, EQ)).toBe('tomorrow/jeudi');
    });
    test('jour décalé fusionné : case tomorrow + 1 (vue ligne) et weekday vendredi (arbre, liste)', () => {
        expect(fusedDayLabel({ id: 'tomorrow + 1', path: 'this_month this_week tomorrow + 1' }, EQ)).toBe('tomorrow + 1/vendredi');
        expect(fusedDayLabel({ id: 'vendredi', path: 'this_month this_week vendredi' }, EQ)).toBe('tomorrow + 1/vendredi');
    });
    test('case de la vue ligne (today / tomorrow au chemin localisé)', () => {
        expect(fusedDayLabel({ id: 'today', path: 'this_month this_week today' }, EQ)).toBe('today/mercredi');
        expect(fusedDayLabel({ id: 'tomorrow', path: 'this_month this_week tomorrow' }, EQ)).toBe('tomorrow/jeudi');
        expect(fusedDayLabel({ id: 'matin', path: 'this_month this_week today matin' }, EQ)).toBeNull();
    });
    test('case de l\'arbre (weekday de la semaine courante)', () => {
        expect(fusedDayLabel({ id: 'mercredi', path: 'this_month this_week mercredi' }, EQ)).toBe('today/mercredi');
        expect(fusedDayLabel({ id: 'jeudi', path: 'this_month this_week jeudi' }, EQ)).toBe('tomorrow/jeudi');
    });
    test('vendredi (table partielle) : seul today est fusionné', () => {
        const FRI = 'vendredi';
        expect(fusedDayLabel({ id: 'vendredi', path: 'this_month this_week vendredi' }, FRI)).toBe('today/vendredi');
        expect(fusedDayLabel({ id: 'tomorrow', path: 'tomorrow' }, FRI)).toBeNull();
    });
    test('weekday hors de la semaine courante, jour non couvert, case heure : pas de libellé', () => {
        expect(fusedDayLabel({ id: 'mercredi', path: 'this_month next_week mercredi' }, EQ)).toBeNull();
        expect(fusedDayLabel({ id: 'lundi', path: 'this_month this_week lundi' }, EQ)).toBeNull();
        expect(fusedDayLabel({ id: 'matin', path: 'today matin' }, EQ)).toBeNull();
        expect(fusedDayLabel({ id: 'matin', path: 'this_month this_week mercredi matin' }, EQ)).toBeNull();
    });
    test('table vide ou absente (fusion désactivée, week-end) : pas de libellé', () => {
        expect(fusedDayLabel({ id: 'today', path: 'today' }, {})).toBeNull();
        expect(fusedDayLabel({ id: 'mercredi', path: 'this_month this_week mercredi' }, undefined)).toBeNull();
    });
});

describe('choix des familles (menu Familles à choix unique, vue ligne)', () => {
    test('trois choix, dans l\'ordre du menu : les deux familles, weekDays seule, rollingDays seule', () => {
        expect(Object.keys(LINE_FAMILY_CHOICES)).toEqual(['all', 'weekDays', 'rollingDays']);
        expect(LINE_FAMILY_CHOICES.all).toEqual(['weekDays', 'rollingDays']);
        expect(LINE_FAMILY_CHOICES.weekDays).toEqual(['weekDays']);
        expect(LINE_FAMILY_CHOICES.rollingDays).toEqual(['rollingDays']);
    });

    test('choix correspondant aux familles enregistrées', () => {
        expect(lineFamilyChoice(['weekDays', 'rollingDays'])).toBe('all');
        expect(lineFamilyChoice(['rollingDays', 'weekDays'])).toBe('all');
        expect(lineFamilyChoice(['weekDays'])).toBe('weekDays');
        expect(lineFamilyChoice(['rollingDays'])).toBe('rollingDays');
    });

    test('familles absentes ou vides (conf ancienne) : les deux familles, comme par défaut', () => {
        expect(lineFamilyChoice(undefined)).toBe('all');
        expect(lineFamilyChoice([])).toBe('all');
    });
});

describe('fusion today : la veille (today - 1)', () => {
    const EQ = 'mercredi';
    test('titre des cases fusionnées : today - 1/mardi (liste, vue ligne, arbre)', () => {
        expect(fusedDayLabel({ id: 'today - 1', path: 'today - 1' }, EQ)).toBe('today - 1/mardi');
        expect(fusedDayLabel({ id: 'today - 1', path: 'this_month this_week today - 1' }, EQ)).toBe('today - 1/mardi');
        expect(fusedDayLabel({ id: 'mardi', path: 'this_month this_week mardi' }, EQ)).toBe('today - 1/mardi');
    });
    test('lundi : la veille tombe un dimanche, mardi n\'est pas fusionné', () => {
        expect(fusedDayLabel({ id: 'mardi', path: 'this_month this_week mardi' }, 'lundi')).toBe('tomorrow/mardi');
        expect(fusedDayLabel({ id: 'today - 1', path: 'today - 1' }, 'lundi')).toBeNull();
    });
    test('cases retirées : la veille et son weekday', () => {
        expect(daySlotIdsHiddenByFusion(EQ, 'rollingDays')).toEqual(['mardi', 'mercredi', 'jeudi']);
        expect(daySlotIdsHiddenByFusion(EQ, 'weekDays')).toEqual(['today - 1', 'today', 'tomorrow']);
    });
    test('le sélecteur de filtre ne propose pas today - 1 : mardi reste mardi sous fusion', () => {
        const thisWeek = slotViewPicker(DEFAULT_CONF, EQ).flatMap(m => m.inner ?? []).find(w => w.path === 'this_month this_week');
        expect(thisWeek.inner.map(d => d.id)).not.toContain('today - 1');
        expect(thisWeek.inner.map(d => d.id)).toContain('mardi');
    });
});

describe('slotViewAdd — période précédente rangée avant son ancre', () => {
    const conf = { ...DEFAULT_CONF, levelMaxIncluded: null }
    const ids = (slots) => slots.map(slot => slot.id)

    test('this_week - 1 avant this_week', () => {
        const slots = slotViewFilterSelection(conf, [['this_month', 'this_week - 1']])
        const month = slots.find(slot => slot.id === 'this_month')
        expect(ids(month.inner).slice(0, 2)).toEqual(['this_week - 1', 'this_week'])
    })

    test('this_month - 1 avant this_month', () => {
        expect(ids(slotViewFilterSelection(conf, [['this_month - 1']])).slice(0, 2)).toEqual(['this_month - 1', 'this_month'])
    })

    test('un créneau décalé positif reste ajouté en fin (following_week + 1)', () => {
        const month = slotViewFilterSelection(conf, [['this_month', 'following_week + 1']]).find(slot => slot.id === 'this_month')
        expect(ids(month.inner).at(-1)).toBe('following_week + 1')
    })
})
