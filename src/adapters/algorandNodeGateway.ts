import algosdk from 'algosdk';
import type { AlgorandNodeGateway } from '../chains/algorand/AlgorandPaymentService';
import type { AlgorandNetworkConfig } from '../config/algorand';

export function createAlgorandNodeGateway(configuration: AlgorandNetworkConfig): AlgorandNodeGateway {
    // Lazy construction: creating a UI adapter does not contact a node.
    let client: algosdk.Algodv2 | undefined;
    const getClient = () => client ||= new algosdk.Algodv2(configuration.algodToken, configuration.algodServer, configuration.algodPort);
    return {
        getSuggestedTransactionParameters: () => getClient().getTransactionParams().do(),
        submitSignedTransactions: async transactions => (await getClient().sendRawTransaction(transactions).do()).txid,
        waitForConfirmation: async id => { await algosdk.waitForConfirmation(getClient(), id, 4); }
    };
}
