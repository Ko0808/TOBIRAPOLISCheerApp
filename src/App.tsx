// 全体の枠。どの画面を出すかは状態の view で決まる（URL の道筋はまだ使わない）。
import type { ComponentType } from 'react';
import { useApp } from './state/AppContext';
import type { View } from './types';
import { Header } from './components/Header';
import { StartBar } from './components/StartBar';
import { BottomNav, Sidebar } from './components/Navigation';
import { Drawer } from './components/Drawer';
import { Toast } from './components/Toast';
import { EntryRefBadge } from './components/EntryRefBadge';
import { KittenLayer } from './components/KittenLayer';
import { ConfirmOpenDialog, DeleteDialog, SurveyDialog, TutorialDialog } from './dialogs/Dialogs';
import { HomeScreen } from './screens/HomeScreen';
import { MissionsScreen } from './screens/MissionsScreen';
import { EventsScreen } from './screens/EventsScreen';
import { RankAllScreen, RankingScreen } from './screens/RankingScreen';
import { MypageScreen } from './screens/MypageScreen';
import { RewardsScreen } from './screens/RewardsScreen';
import { LoginScreen } from './screens/LoginScreen';
import { AccountScreen } from './screens/AccountScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { NoticesScreen } from './screens/NoticesScreen';
import { ContactScreen } from './screens/ContactScreen';
import { AdminScreen } from './screens/AdminScreen';
import { DataScreen } from './screens/DataScreen';

const SCREENS: Record<View, ComponentType> = {
  home: HomeScreen,
  missions: MissionsScreen,
  detail: MissionsScreen,
  events: EventsScreen,
  ranking: RankingScreen,
  rankAll: RankAllScreen,
  mypage: MypageScreen,
  rewards: RewardsScreen,
  login: LoginScreen,
  account: AccountScreen,
  settings: SettingsScreen,
  notices: NoticesScreen,
  contact: ContactScreen,
  admin: AdminScreen,
  data: DataScreen,
};

export default function App() {
  const { st, wide } = useApp();
  const Screen = SCREENS[st.view];
  return (
    <div className="app-root">
      <div className="app-wrap">
        {wide && <Sidebar />}
        <div className="body-col">
          <Header />
          <StartBar />
          <main className={'main noscroll' + (st.view === 'admin' ? ' main-admin' : '')} key={st.view}>
            <Screen />
          </main>
          {!wide && <BottomNav />}
        </div>
        <Drawer />
        <ConfirmOpenDialog />
        <DeleteDialog />
        <TutorialDialog />
        <SurveyDialog />
        <Toast />
      </div>
      <EntryRefBadge />
      <KittenLayer />
    </div>
  );
}
