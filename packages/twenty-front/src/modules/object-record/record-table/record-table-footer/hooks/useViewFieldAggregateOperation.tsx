import { RecordTableColumnAggregateFooterDropdownContext } from '@/object-record/record-table/record-table-footer/components/RecordTableColumnAggregateFooterDropdownContext';
import { viewFieldAggregateOperationState } from '@/object-record/record-table/record-table-footer/states/viewFieldAggregateOperationState';
import { type ExtendedAggregateOperations } from '@/object-record/record-table/types/ExtendedAggregateOperations';
import { convertExtendedAggregateOperationToAggregateOperation } from '@/object-record/utils/convertExtendedAggregateOperationToAggregateOperation';
import { PageLayoutComponentInstanceContext } from '@/page-layout/states/contexts/PageLayoutComponentInstanceContext';
import { recordTableWidgetViewDraftComponentState } from '@/page-layout/states/recordTableWidgetViewDraftComponentState';
import { constructViewFromRecordTableWidgetViewSnapshot } from '@/page-layout/widgets/record-table/utils/constructViewFromRecordTableWidgetViewSnapshot';
import { WidgetComponentInstanceContext } from '@/page-layout/widgets/states/contexts/WidgetComponentInstanceContext';
import { useAvailableComponentInstanceId } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceId';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { usePerformViewFieldAPIPersist } from '@/views/hooks/internal/usePerformViewFieldAPIPersist';
import { useGetCurrentViewOnly } from '@/views/hooks/useGetCurrentViewOnly';
import { useAtomValue, useStore } from 'jotai';
import { useContext } from 'react';
import { isDefined } from 'twenty-shared/utils';

const NO_PAGE_LAYOUT_INSTANCE_ID = 'no-page-layout-instance';

export const useViewFieldAggregateOperation = () => {
  const { fieldMetadataId } = useContext(
    RecordTableColumnAggregateFooterDropdownContext,
  );

  const { currentView: currentViewFromGlobalStore } = useGetCurrentViewOnly();

  // Dashboard record table widgets are not stored in the global view store,
  // so we fall back to the widget's draft view when we're rendered inside one.
  const widgetId = useAvailableComponentInstanceId(
    WidgetComponentInstanceContext,
  );
  const pageLayoutInstanceId = useAvailableComponentInstanceId(
    PageLayoutComponentInstanceContext,
  );

  const recordTableWidgetViewDraftState = useAtomComponentStateCallbackState(
    recordTableWidgetViewDraftComponentState,
    pageLayoutInstanceId ?? NO_PAGE_LAYOUT_INSTANCE_ID,
  );

  const store = useStore();
  const recordTableWidgetViewDraftByWidgetId = useAtomValue(
    recordTableWidgetViewDraftState,
  );

  const draftSnapshot = isDefined(widgetId)
    ? recordTableWidgetViewDraftByWidgetId[widgetId]
    : undefined;

  const viewFromDraft = isDefined(draftSnapshot)
    ? constructViewFromRecordTableWidgetViewSnapshot(draftSnapshot)
    : undefined;

  const currentView = viewFromDraft ?? currentViewFromGlobalStore;

  const currentViewField = currentView?.viewFields?.find(
    (viewField) => viewField.fieldMetadataId === fieldMetadataId,
  );

  const rawDraftViewField = draftSnapshot?.viewFields.find(
    (field) => field.fieldMetadataId === fieldMetadataId,
  );

  // Fields added while customizing a dashboard widget don't have a persisted
  // ViewField id yet, so they can't be updated through the metadata API.
  const isUnpersistedDraftViewField =
    isDefined(rawDraftViewField) && !isDefined(rawDraftViewField.id);

  const { performViewFieldAPIUpdate } = usePerformViewFieldAPIPersist();
  const updateViewFieldAggregateOperation = async (
    aggregateOperation: ExtendedAggregateOperations | null,
  ) => {
    if (!currentViewField) {
      throw new Error('ViewField not found');
    }

    const convertedAggregateOperation = isDefined(aggregateOperation)
      ? convertExtendedAggregateOperationToAggregateOperation(
          aggregateOperation,
        )
      : null;

    if (isDefined(widgetId) && isUnpersistedDraftViewField) {
      store.set(recordTableWidgetViewDraftState, (prev) => {
        const widgetViewDraft = prev[widgetId];

        if (!isDefined(widgetViewDraft)) {
          return prev;
        }

        return {
          ...prev,
          [widgetId]: {
            ...widgetViewDraft,
            viewFields: widgetViewDraft.viewFields.map((field) =>
              field.fieldMetadataId === fieldMetadataId
                ? { ...field, aggregateOperation: convertedAggregateOperation }
                : field,
            ),
          },
        };
      });

      return;
    }

    await performViewFieldAPIUpdate([
      {
        input: {
          id: currentViewField.id,
          update: {
            isVisible: currentViewField.isVisible,
            position: currentViewField.position,
            size: currentViewField.size,
            aggregateOperation: convertedAggregateOperation,
          },
        },
      },
    ]);
  };

  const viewFieldAggregateOperation = useAtomFamilyStateValue(
    viewFieldAggregateOperationState,
    { viewFieldId: currentViewField?.id ?? '' },
  );

  return {
    updateViewFieldAggregateOperation,
    currentViewFieldAggregateOperation: viewFieldAggregateOperation,
  };
};
