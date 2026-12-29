import { LocationGeofencingEventType } from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { useSession } from '@/contracts';
import { OfflineError, useHospitalMutations, useHospitals } from '@/features/visit/arrival/data';
import { type GeofenceStatus, syncArrivalGeofences } from '@/features/visit/arrival/geofencing';
import { HospitalCard } from '@/features/visit/arrival/HospitalCard';
import { HospitalForm } from '@/features/visit/arrival/HospitalForm';
import { PermissionCard } from '@/features/visit/arrival/PermissionCard';
import { useArrivalPermissions } from '@/features/visit/arrival/permissions';
import { MAX_REGIONS } from '@/features/visit/arrival/regions';
import { type ArrivalResult, handleGeofenceEvent } from '@/features/visit/arrival/task';
import { startVisitManually } from '@/features/visit/startVisit';
import { env } from '@/lib/env';
import { Button, EmptyState, ErrorState, Loading, Notice, Screen, Section } from '@/ui';

const OFFLINE = '인터넷에 연결되어 있지 않아요.';

const simulationMessage: Record<ArrivalResult, string> = {
  notified: '도착 알림을 보냈어요. 알림을 눌러 주세요.',
  suppressed: '3시간 안에 이미 알려 드려서 다시 보내지 않았어요.',
  ignored: '이 병원은 시뮬레이션할 수 없어요.',
};

export default function HospitalsScreen() {
  const router = useRouter();
  const { userId } = useSession();
  const hospitals = useHospitals(userId);
  const { add, update, remove } = useHospitalMutations(userId);
  const permissions = useArrivalPermissions();
  const [adding, setAdding] = useState(false);
  const [geofence, setGeofence] = useState<GeofenceStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  const list = hospitals.data;
  const background = permissions.permissions?.background;

  // 병원 목록이나 권한이 바뀌면 감시 영역을 다시 등록한다. 목록을 못 읽었으면 기존 등록을 둔다.
  useEffect(() => {
    if (!list) return;
    let current = true;
    void syncArrivalGeofences(list).then((status) => {
      if (current) setGeofence(status);
    });
    return () => {
      current = false;
    };
  }, [list, background]);

  const start = async (hospitalId: string) => {
    setStartingId(hospitalId);
    setMessage(null);
    try {
      const { visitId } = await startVisitManually(hospitalId);
      router.push({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setMessage('진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setStartingId(null);
    }
  };

  // 실제 지오펜스 진입과 같은 처리 함수를 부른다.
  const simulate = async (hospitalId: string) => {
    setMessage(null);
    try {
      if (permissions.permissions && !permissions.permissions.notifications) {
        setMessage('알림을 허용해야 시뮬레이션할 수 있어요.');
        return;
      }
      const result = await handleGeofenceEvent({
        data: {
          eventType: LocationGeofencingEventType.Enter,
          region: { identifier: hospitalId, latitude: 0, longitude: 0, radius: 0 },
        },
      });
      setMessage(simulationMessage[result]);
    } catch {
      setMessage('도착 알림을 보내지 못했어요.');
    }
  };

  const failed = add.error ?? update.error ?? remove.error;
  const offline = hospitals.fetchStatus === 'paused' || hospitals.error instanceof OfflineError;
  const resetErrors = () => {
    add.reset();
    update.reset();
    remove.reset();
  };

  const content = () => {
    if (!list) {
      if (offline) {
        return <ErrorState message={OFFLINE} onRetry={() => void hospitals.refetch()} />;
      }
      if (hospitals.isError) {
        return (
          <ErrorState
            message="병원을 불러오지 못했어요."
            onRetry={() => void hospitals.refetch()}
          />
        );
      }
      return <Loading />;
    }
    return (
      <>
        {offline ? (
          <Section>
            <Notice message={`${OFFLINE} 저장해 둔 목록을 보여 드려요.`} />
          </Section>
        ) : null}
        {list.length === 0 && !adding ? (
          <EmptyState title="등록한 병원이 없어요" message="자주 가는 병원을 추가해 주세요." />
        ) : null}
        {list.map((hospital) => (
          <HospitalCard
            key={hospital.hospitalId}
            hospital={hospital}
            busy={update.isPending || remove.isPending}
            starting={startingId === hospital.hospitalId}
            onChange={(change) => {
              resetErrors();
              update.mutate({ hospitalId: hospital.hospitalId, ...change });
            }}
            onRemove={() => {
              resetErrors();
              remove.mutate(hospital.hospitalId);
            }}
            onStart={() => void start(hospital.hospitalId)}
            onSimulate={env.demoMode ? () => void simulate(hospital.hospitalId) : undefined}
          />
        ))}
      </>
    );
  };

  const tooMany = (list?.filter((h) => h.alertEnabled).length ?? 0) > MAX_REGIONS;

  return (
    <Screen
      header={
        message || failed ? (
          <>
            {failed ? (
              <Notice
                tone="danger"
                message={
                  failed instanceof OfflineError
                    ? `${OFFLINE} 저장하지 못했어요.`
                    : '저장하지 못했어요. 다시 해 주세요.'
                }
              />
            ) : null}
            {message ? <Notice tone="soft" message={message} /> : null}
          </>
        ) : undefined
      }
      footer={
        adding ? undefined : (
          <Button
            label="병원 추가"
            onPress={() => {
              resetErrors();
              setAdding(true);
            }}
          />
        )
      }
    >
      {adding ? (
        <HospitalForm
          saving={add.isPending}
          onCancel={() => {
            resetErrors();
            setAdding(false);
          }}
          onSubmit={(input) => {
            resetErrors();
            add.mutate(input, { onSuccess: () => setAdding(false) });
          }}
        />
      ) : null}
      <PermissionCard state={permissions} />
      {geofence === 'error' || tooMany ? (
        <Section>
          {geofence === 'error' ? (
            <Notice message="도착 알림을 켜지 못했어요. 휴대폰 위치가 켜져 있는지 확인해 주세요." />
          ) : null}
          {tooMany ? (
            <Notice message={`도착 알림은 병원 ${MAX_REGIONS}곳까지만 켤 수 있어요.`} />
          ) : null}
        </Section>
      ) : null}
      {content()}
    </Screen>
  );
}
