export enum TransactionType {
  INCOME = 'income',
  EXPENSE = 'expense',
}

// Only the server creates a starting balance; the app shows it read-only, as archived.
export enum TransactionKind {
  REGULAR = 'regular',
  INITIAL_BALANCE = 'initial_balance',
}

export enum AppColor {
  SLATE = 'slate',
  AMBER = 'amber',
  EVERGREEN = 'evergreen',
  INDIGO = 'indigo',
  CLAY = 'clay',
  PLUM = 'plum',
}

export enum LimitType {
  CATEGORY = 'category',
  OTHERS = 'others',
}

export enum SpaceType {
  PERSONAL = 'personal',
  GROUP = 'group',
}

export enum ScreenNames {
  HOME_TAB = 'Home',
  LIMITS_TAB = 'Limits',
  HOME_SCREEN = 'HomeScreen',
  TRANSACTION_EDITOR_SCREEN = 'TransactionEditorScreen',
  TRANSACTION_CATEGORIES_SCREEN = 'TransactionCategoriesScreen',
  TRANSACTIONS_TAB = 'Transactions',
  STATS_TAB = 'Stats',
  STATS_OVERVIEW_SCREEN = 'StatsOverviewScreen',
  STATS_TRANSACTIONS_SCREEN = 'StatsTransactionsScreen',
  SETTINGS_TAB = 'Settings',
  CATEGORIES_SCREEN = 'CategoriesScreen',
  CATEGORY_EDITOR_SCREEN = 'CategoryEditorScreen',
  CREATE_SPACE_SCREEN = 'CreateSpaceScreen',
  MEMBERS_SCREEN = 'MembersScreen',
  ACCEPT_INVITE_SCREEN = 'AcceptInviteScreen',
  ACCOUNT_SETTINGS_SCREEN = 'AccountSettingsScreen',
  CHANGE_PASSWORD_SCREEN = 'ChangePasswordScreen',
  DELETE_ACCOUNT_SCREEN = 'DeleteAccountScreen',
  LAUNCH_SCREEN = 'LaunchScreen',
  WELCOME_SCREEN = 'WelcomeScreen',
  SIGN_IN_SCREEN = 'SignInScreen',
  SIGN_UP_SCREEN = 'SighUpScreen',
  VERIFY_EMAIL_SCREEN = 'VerifyEmailScreen',
  FORGOT_PASSWORD_SCREEN = 'ForgotPasswordScreen',
  RESET_CODE_SCREEN = 'ResetCodeScreen',
  NEW_PASSWORD_SCREEN = 'NewPasswordScreen',
  PENDING_DELETION_SCREEN = 'PendingDeletionScreen',
  SPACE_ACCESS_LOST_SCREEN = 'SpaceAccessLostScreen',
  DELETION_CANCELLED_SCREEN = 'DeletionCancelledScreen',
  ACCOUNT_DELETED_SCREEN = 'AccountDeletedScreen',
}
