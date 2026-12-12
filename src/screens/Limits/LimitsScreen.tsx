import { useRef } from 'react';
import type { ScrollView } from 'react-native';
import { ActivityIndicator, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';

import type { LimitModel } from '@api/models';
import {
  BottomSheetModal as BottomModal,
  EmptyState,
  FrameScrollView,
  GlassHeader,
  Icon,
  ScreenFrame,
  useGlassHeader,
  useTabBarInset,
  SectionError,
} from '@components';
import {
  useConfirmAction,
  useRefreshFailure,
  useScreenRefresh,
  useSpaceRefresh,
  useTheme,
  useThemedStyles,
} from '@hooks';
import { getLoadState } from '@redux/api/loadState';
import { useAppSelector, useSpaceArg } from '@redux/hooks';
import { useGetLimitsQuery } from '@redux/state/limit/api';
import { EMPTY_LIMITS } from '@redux/state/limit/selectors';
import { selectCurrentSpaceCurrencyCode } from '@redux/state/space/selectors';
import LimitEditorSheet from './components/LimitEditor/LimitEditorSheet';
import DeleteLimitDialog from './components/DeleteLimitDialog/DeleteLimitDialog';
import TotalLimitCard from './components/TotalLimitCard/TotalLimitCard';
import OverAllocationBanner from './components/OverAllocationBanner/OverAllocationBanner';
import LimitsHeader from './components/LimitsHeader/LimitsHeader';
import LimitsEmptyState from './components/LimitsEmptyState/LimitsEmptyState';
import CategoryLimitsSection from './components/CategoryLimitsSection/CategoryLimitsSection';
import LimitDetailsSheet from './components/LimitDetails/LimitDetailsSheet';
import useLimitEditor from './hooks/useLimitEditor';
import useLimitInspection from './hooks/useLimitInspection';

import { FAB_GAP } from '@shared/constants';
import createStyles from './style';

// The part of the screen left above the editor, which fills the rest: with no room to rise, the keyboard only shrinks it.
const EDITOR_TOP_GAP = 0.06;
// The title row, 44 pt.
const ESTIMATED_HEADER_ROWS = 44;

const LimitsScreen = () => {
  const { colors } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { obstruction } = useTabBarInset();
  const { height: windowHeight } = useWindowDimensions();
  useSpaceRefresh();
  const limitsQuery = useGetLimitsQuery(useSpaceArg());
  const { currentData, refetch } = limitsQuery;
  const scrollRef = useRef<ScrollView>(null);
  const bodyRef = useRef<View>(null);
  const header = useGlassHeader(ESTIMATED_HEADER_ROWS);
  const screenRefresh = useScreenRefresh({
    scrollRef,
    refresh: refetch,
    isBusy: limitsQuery.isFetching,
    progressViewOffset: header.contentTop,
  });
  const { isLoading, hasError, hasRefreshError } = getLoadState(limitsQuery);
  const { total, categoryLimits, overAllocation } = currentData ?? EMPTY_LIMITS;
  const currencyCode = useAppSelector(selectCurrentSpaceCurrencyCode);

  const { editorTarget, editorKey, openEditor, editorRef } = useLimitEditor();
  const limitDeletion = useConfirmAction<LimitModel>();
  const inspection = useLimitInspection({ limits: currentData, openEditor: (limit) => openEditor({ limit }) });
  // Only the open inspection shows a failed refresh of the limits; the overview's own banner is a separate follow-up.
  const refreshFailure = useRefreshFailure({
    failed: hasRefreshError && inspection.inspection !== null,
    isUpdating: limitsQuery.isFetching,
    retry: refetch,
    explains: inspection.explainsRefresh,
  });

  const isFullyEmpty = !total && categoryLimits.length === 0;

  return (
    <>
      <BottomModal ref={editorRef} fillContent snapPoint="100%" topInset={windowHeight * EDITOR_TOP_GAP}>
        <LimitEditorSheet
          key={editorKey}
          limit={editorTarget.limit}
          initialScope={editorTarget.scope}
          onRequestDelete={limitDeletion.open}
        />
      </BottomModal>

      <LimitDetailsSheet
        inspection={inspection.inspection}
        currencyCode={currencyCode}
        refresh={refreshFailure}
        onClose={inspection.close}
        onEdit={inspection.edit}
        onDismissed={inspection.onDismissed}
      />

      <DeleteLimitDialog deletion={limitDeletion} currencyCode={currencyCode} />

      <ScreenFrame edges={['left', 'right']}>
        <BlurTargetView ref={bodyRef} style={styles.body}>
          <FrameScrollView
            ref={scrollRef}
            testID="limits-body"
            {...screenRefresh}
            style={styles.body}
            contentContainerStyle={{ paddingTop: header.contentTop }}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.container}>
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator color={colors.accent} />
                </View>
              ) : hasError ? (
                <SectionError text="Couldn’t load your limits. Nothing in your space changed." onRetry={refetch} />
              ) : isFullyEmpty ? (
                <LimitsEmptyState
                  onSetTotalLimit={() => openEditor({ scope: 'total' })}
                  onAddCategoryLimit={() => openEditor({ scope: 'category' })}
                />
              ) : (
                <>
                  {total ? (
                    <TotalLimitCard
                      total={total}
                      currencyCode={currencyCode}
                      onEdit={() => openEditor({ limit: total })}
                    />
                  ) : (
                    <EmptyState
                      icon="limit"
                      title="No monthly total"
                      description="Category limits work on their own. A total caps every expense in the space."
                      actionLabel="Set monthly total"
                      actionVariant="tertiary"
                      onActionPress={() => openEditor({ scope: 'total' })}
                    />
                  )}

                  {overAllocation && (
                    <OverAllocationBanner
                      overAllocation={overAllocation}
                      currencyCode={currencyCode}
                      onRaiseTotal={() => openEditor({ limit: total ?? undefined, scope: 'total' })}
                    />
                  )}

                  <CategoryLimitsSection
                    categoryLimits={categoryLimits}
                    currencyCode={currencyCode}
                    onAddLimit={() => openEditor({ scope: 'category' })}
                    onSelectLimit={inspection.open}
                  />
                </>
              )}
            </View>
          </FrameScrollView>
        </BlurTargetView>

        {/* The month the limits count stays in view while they scroll under it. */}
        <GlassHeader
          rowsHeight={header.rowsHeight}
          onRowsHeight={header.onRowsHeight}
          blurTarget={bodyRef}
          rowsStyle={styles.headerRows}
        >
          <LimitsHeader />
        </GlassHeader>
      </ScreenFrame>

      {!isFullyEmpty && (
        <TouchableOpacity
          style={[styles.fab, obstruction > 0 && { bottom: obstruction + FAB_GAP }]}
          onPress={() => openEditor({ scope: 'category' })}
          activeOpacity={0.85}
        >
          <Icon name="plus" size={24} color={colors.onAccent} strokeWidth={2.4} />
        </TouchableOpacity>
      )}
    </>
  );
};

export default LimitsScreen;
