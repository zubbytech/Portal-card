export const PORTALCARD_REGISTRY_ABI = {
  source: {
    hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
    language: 'ink! 4.3.0',
    compiler: 'rustc 1.77.0',
  },
  contract: {
    name: 'portalcard_registry',
    version: '0.1.0',
    authors: ['PortalCard Contributors'],
  },
  spec: {
    constructors: [
      {
        args: [],
        default: false,
        docs: [],
        label: 'new',
        payable: false,
        returnType: { displayName: ['ink_primitives', 'ConstructorResult'], type: 0 },
        selector: '0x9bae9d5e',
      },
    ],
    docs: [],
    environment: {
      accountId: { displayName: ['AccountId'], type: 5 },
      balance: { displayName: ['Balance'], type: 6 },
      blockNumber: { displayName: ['BlockNumber'], type: 7 },
      chainExtension: { displayName: ['ChainExtension'], type: 8 },
      hash: { displayName: ['Hash'], type: 9 },
      maxEventTopics: 4,
      timestamp: { displayName: ['Timestamp'], type: 4 },
    },
    events: [
      {
        args: [
          { docs: [], indexed: true, label: 'owner', type: { displayName: ['AccountId'], type: 5 } },
          { docs: [], indexed: false, label: 'token', type: { displayName: ['String'], type: 1 } },
          { docs: [], indexed: false, label: 'amount', type: { displayName: ['String'], type: 1 } },
          { docs: [], indexed: false, label: 'network', type: { displayName: ['String'], type: 1 } },
        ],
        docs: [],
        label: 'CardRecorded',
      },
    ],
    lang_error: { displayName: ['ink', 'LangError'], type: 10 },
    messages: [
      {
        args: [
          { label: 'token', type: { displayName: ['String'], type: 1 } },
          { label: 'amount', type: { displayName: ['String'], type: 1 } },
          { label: 'network', type: { displayName: ['String'], type: 1 } },
        ],
        default: false,
        docs: ['Records a user bridge card on Portaldot Mainnet.'],
        label: 'record_card',
        mutates: true,
        payable: false,
        returnType: { displayName: ['ink', 'MessageResult'], type: 11 },
        selector: '0x52454344',
      },
      {
        args: [{ label: 'owner', type: { displayName: ['AccountId'], type: 5 } }],
        default: false,
        docs: ['Returns the latest recorded bridge card for a wallet address.'],
        label: 'get_card',
        mutates: false,
        payable: false,
        returnType: { displayName: ['ink', 'MessageResult'], type: 13 },
        selector: '0x47455443',
      },
      {
        args: [],
        default: false,
        docs: ['Returns total card records emitted across all users.'],
        label: 'total_cards',
        mutates: false,
        payable: false,
        returnType: { displayName: ['ink', 'MessageResult'], type: 15 },
        selector: '0x544f5443',
      },
      {
        args: [],
        default: false,
        docs: ['Returns count of distinct wallet addresses that recorded a card.'],
        label: 'total_wallets',
        mutates: false,
        payable: false,
        returnType: { displayName: ['ink', 'MessageResult'], type: 15 },
        selector: '0x544f5457',
      },
    ],
  },
  types: [
    {
      id: 0,
      type: {
        def: {
          variant: {
            variants: [
              { fields: [{ type: 16 }], index: 0, name: 'Ok' },
              { fields: [{ type: 10 }], index: 1, name: 'Err' },
            ],
          },
        },
        params: [
          { name: 'T', type: 16 },
          { name: 'E', type: 10 },
        ],
        path: ['Result'],
      },
    },
    { id: 1, type: { def: { primitive: 'str' } } },
    { id: 2, type: { def: { primitive: 'u8' } } },
    {
      id: 3,
      type: {
        def: {
          composite: {
            fields: [
              { name: 'token', type: 1, typeName: 'String' },
              { name: 'amount', type: 1, typeName: 'String' },
              { name: 'network', type: 1, typeName: 'String' },
              { name: 'recorded_at', type: 4, typeName: 'Timestamp' },
            ],
          },
        },
        path: ['portalcard_registry', 'portalcard_registry', 'CardRecord'],
      },
    },
    { id: 4, type: { def: { primitive: 'u64' } } },
    {
      id: 5,
      type: {
        def: { composite: { fields: [{ type: 17 }] } },
        path: ['ink_primitives', 'types', 'AccountId'],
      },
    },
    { id: 6, type: { def: { primitive: 'u128' } } },
    { id: 7, type: { def: { primitive: 'u32' } } },
    { id: 8, type: { def: { variant: { variants: [] } } } },
    {
      id: 9,
      type: {
        def: { composite: { fields: [{ type: 17 }] } },
        path: ['ink_primitives', 'types', 'Hash'],
      },
    },
    {
      id: 10,
      type: {
        def: {
          variant: {
            variants: [{ index: 1, name: 'CouldNotReadInput' }],
          },
        },
        path: ['ink_primitives', 'LangError'],
      },
    },
    {
      id: 11,
      type: {
        def: {
          variant: {
            variants: [
              { fields: [{ type: 12 }], index: 0, name: 'Ok' },
              { fields: [{ type: 10 }], index: 1, name: 'Err' },
            ],
          },
        },
        params: [
          { name: 'T', type: 12 },
          { name: 'E', type: 10 },
        ],
        path: ['Result'],
      },
    },
    {
      id: 12,
      type: {
        def: {
          variant: {
            variants: [
              { fields: [{ type: 16 }], index: 0, name: 'Ok' },
              { fields: [{ type: 18 }], index: 1, name: 'Err' },
            ],
          },
        },
        params: [
          { name: 'T', type: 16 },
          { name: 'E', type: 18 },
        ],
        path: ['Result'],
      },
    },
    {
      id: 13,
      type: {
        def: {
          variant: {
            variants: [
              { fields: [{ type: 14 }], index: 0, name: 'Ok' },
              { fields: [{ type: 10 }], index: 1, name: 'Err' },
            ],
          },
        },
        params: [
          { name: 'T', type: 14 },
          { name: 'E', type: 10 },
        ],
        path: ['Result'],
      },
    },
    {
      id: 14,
      type: {
        def: {
          variant: {
            variants: [
              { index: 0, name: 'None' },
              { fields: [{ type: 3 }], index: 1, name: 'Some' },
            ],
          },
        },
        params: [{ name: 'T', type: 3 }],
        path: ['Option'],
      },
    },
    {
      id: 15,
      type: {
        def: {
          variant: {
            variants: [
              { fields: [{ type: 4 }], index: 0, name: 'Ok' },
              { fields: [{ type: 10 }], index: 1, name: 'Err' },
            ],
          },
        },
        params: [
          { name: 'T', type: 4 },
          { name: 'E', type: 10 },
        ],
        path: ['Result'],
      },
    },
    { id: 16, type: { def: { tuple: [] } } },
    { id: 17, type: { def: { array: { len: 32, type: 2 } } } },
    {
      id: 18,
      type: {
        def: {
          variant: {
            variants: [
              { index: 0, name: 'EmptyField' },
              { index: 1, name: 'FieldTooLong' },
            ],
          },
        },
        path: ['portalcard_registry', 'portalcard_registry', 'Error'],
      },
    },
  ],
  version: 4,
};
