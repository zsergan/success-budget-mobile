import NetInfo from '@react-native-community/netinfo';

// A Wi-Fi link alone is not the internet: only a failed reachability check confirms it is gone.
export const isConfirmedOffline = async () => {
  try {
    const network = await NetInfo.fetch();

    return network.isConnected === false || network.isInternetReachable === false;
  } catch {
    return false;
  }
};
