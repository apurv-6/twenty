import { useListenToBrowserEvent } from '@/browser-event/hooks/useListenToBrowserEvent';
import { useInvalidateMetadataStore } from '@/metadata-store/hooks/useInvalidateMetadataStore';
import { SSE_CLIENT_RECONNECTED_EVENT_NAME } from '@/sse-db-event/constants/SseClientReconnectedEventName';

export const MetadataStoreReconnectSSEEffect = () => {
  const { invalidateMetadataStore } = useInvalidateMetadataStore();

  useListenToBrowserEvent({
    eventName: SSE_CLIENT_RECONNECTED_EVENT_NAME,
    onBrowserEvent: () => {
      invalidateMetadataStore();
    },
  });

  return null;
};
