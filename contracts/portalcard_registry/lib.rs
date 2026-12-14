#![cfg_attr(not(feature = "std"), no_std, no_main)]

#[ink::contract]
mod portalcard_registry {
    use ink::prelude::string::String;
    use ink::storage::Mapping;

    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum Error {
        EmptyField,
        FieldTooLong,
    }

    #[derive(Debug, Clone, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(
        feature = "std",
        derive(scale_info::TypeInfo, ink::storage::traits::StorageLayout)
    )]
    pub struct CardRecord {
        pub token: String,
        pub amount: String,
        pub network: String,
        pub recorded_at: Timestamp,
    }

    #[ink(event)]
    pub struct CardRecorded {
        #[ink(topic)]
        owner: AccountId,
        token: String,
        amount: String,
        network: String,
    }

    #[ink(storage)]
    pub struct PortalCardRegistry {
        cards: Mapping<AccountId, CardRecord>,
        total_cards: u64,
        total_wallets: u64,
    }

    impl PortalCardRegistry {
        #[ink(constructor, selector = 0x9BAE9D5E)]
        pub fn new() -> Self {
            Self {
                cards: Mapping::default(),
                total_cards: 0,
                total_wallets: 0,
            }
        }

        /// Records a user's verified bridge card on Portaldot Mainnet.
        #[ink(message, selector = 0x52454344)]
        pub fn record_card(
            &mut self,
            token: String,
            amount: String,
            network: String,
        ) -> Result<(), Error> {
            if token.is_empty() || amount.is_empty() || network.is_empty() {
                return Err(Error::EmptyField);
            }
            if token.len() > 32 || amount.len() > 48 || network.len() > 64 {
                return Err(Error::FieldTooLong);
            }

            let caller = self.env().caller();
            if self.cards.get(caller).is_none() {
                self.total_wallets = self.total_wallets.saturating_add(1);
            }

            let record = CardRecord {
                token: token.clone(),
                amount: amount.clone(),
                network: network.clone(),
                recorded_at: self.env().block_timestamp(),
            };

            self.cards.insert(caller, &record);
            self.total_cards = self.total_cards.saturating_add(1);

            self.env().emit_event(CardRecorded {
                owner: caller,
                token,
                amount,
                network,
            });

            Ok(())
        }

        /// Returns the latest recorded bridge card for a given wallet address.
        #[ink(message, selector = 0x47455443)]
        pub fn get_card(&self, owner: AccountId) -> Option<CardRecord> {
            self.cards.get(owner)
        }

        /// Returns total card records emitted across all users.
        #[ink(message, selector = 0x544F5443)]
        pub fn total_cards(&self) -> u64 {
            self.total_cards
        }

        /// Returns count of distinct wallet addresses that recorded a card.
        #[ink(message, selector = 0x544F5457)]
        pub fn total_wallets(&self) -> u64 {
            self.total_wallets
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[ink::test]
        fn record_and_read_card_works() {
            let mut contract = PortalCardRegistry::new();
            assert_eq!(contract.total_cards(), 0);
            assert_eq!(contract.total_wallets(), 0);

            let res = contract.record_card(
                String::from("POT"),
                String::from("3.00"),
                String::from("Portaldot iBridge"),
            );
            assert!(res.is_ok());
            assert_eq!(contract.total_cards(), 1);
            assert_eq!(contract.total_wallets(), 1);

            let caller = ink::env::test::default_accounts::<ink::env::DefaultEnvironment>().alice;
            let saved = contract.get_card(caller).expect("card must exist");
            assert_eq!(saved.token, "POT");
            assert_eq!(saved.amount, "3.00");
        }
    }
}
