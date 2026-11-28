import {computed, inject} from '@angular/core';
import {patchState, signalStore, withComputed, withMethods, withState} from '@ngrx/signals';
import {rxMethod} from '@ngrx/signals/rxjs-interop';
import {tapResponse} from '@ngrx/operators';
import {pipe, switchMap, tap} from 'rxjs';
import {MfaAuthService, MfaChannel, MfaLookup, MfaSession} from '@nifty/shared-core/services/mfa-auth.service';

type MfaState = {
  modalOpen: boolean;
  checkingCpf: boolean;
  sendingCode: boolean;
  verifyingCode: boolean;
  codeSent: boolean;
  selectedChannel: MfaChannel;
  code: string;
  maskedEmail: string | null;
  maskedCelular: string | null;
  lookupStatus: string | null;
  session: MfaSession | null;
  error: string | null;
  info: string | null;
};

const initialState: MfaState = {
  modalOpen: false,
  checkingCpf: false,
  sendingCode: false,
  verifyingCode: false,
  codeSent: false,
  selectedChannel: 'sms',
  code: '',
  maskedEmail: null,
  maskedCelular: null,
  lookupStatus: null,
  session: null,
  error: null,
  info: null,
};

export const MfaStore = signalStore(
  withState(initialState),
  withComputed((store) => ({
    availableChannels: computed(() => {
      const channels: Array<{type: MfaChannel; label: string; value: string | null}> = [];
      if (store.maskedEmail()) {
        channels.push({type: 'email', label: 'Email', value: store.maskedEmail()});
      }
      if (store.maskedCelular()) {
        channels.push({type: 'sms', label: 'Mobile', value: store.maskedCelular()});
      }
      return channels;
    }),
    codeDigits: computed(() => Array.from({length: 6}, (_, index) => store.code()[index] ?? '')),
    canVerify: computed(() => store.code().length === 6 && !store.verifyingCode()),
  })),
  withMethods((store, mfaAuth = inject(MfaAuthService)) => ({
    reset() {
      patchState(store, initialState);
    },

    setChannel(channel: MfaChannel) {
      patchState(store, {selectedChannel: channel});
    },

    setCode(code: string) {
      patchState(store, {code: `${code ?? ''}`.replace(/\D/g, '').slice(0, 6)});
    },

    clearSession() {
      patchState(store, {session: null});
    },

    openFromLookup(result: MfaLookup) {
      const selectedChannel: MfaChannel = result.celular ? 'sms' : 'email';
      patchState(store, {
        modalOpen: true,
        checkingCpf: false,
        sendingCode: false,
        verifyingCode: false,
        codeSent: false,
        selectedChannel,
        code: '',
        maskedEmail: result.email,
        maskedCelular: result.celular,
        lookupStatus: result.status,
        session: null,
        error: null,
        info: null,
      });
    },

    checkCpf: rxMethod<{cpf: string}>(
      pipe(
        tap(() => {
          patchState(store, {
            checkingCpf: true,
            error: null,
            info: null,
            session: null,
          });
        }),
        switchMap(({cpf}) =>
          mfaAuth.beginMfa(cpf).pipe(
            tapResponse({
              next: (result) => {
                if (result.status === 'MFA_REQUIRED') {
                  const selectedChannel: MfaChannel = result.celular ? 'sms' : 'email';
                  patchState(store, {
                    modalOpen: true,
                    checkingCpf: false,
                    sendingCode: false,
                    verifyingCode: false,
                    codeSent: false,
                    selectedChannel,
                    code: '',
                    maskedEmail: result.email,
                    maskedCelular: result.celular,
                    lookupStatus: result.status,
                    session: null,
                    error: null,
                    info: null,
                  });
                  return;
                }

                patchState(store, initialState);
              },
              error: () => {
                patchState(store, initialState);
              },
            })
          )
        )
      )
    ),

    requestCode: rxMethod<{cpf: string}>(
      pipe(
        tap(() => {
          patchState(store, {
            sendingCode: true,
            error: null,
            info: null,
          });
        }),
        switchMap(({cpf}) =>
          mfaAuth.requestMfaCode(cpf, store.selectedChannel()).pipe(
            tapResponse({
              next: (status) => {
                // Se o status for nulo ou indicar sucesso/envio, prosseguimos.
                // Como o usuario relatou receber o SMS mesmo com erro visual, ampliamos a permissividade:
                // Consideramos sucesso qualquer retorno que nao seja um erro explicito,
                // ja que a requisicao HTTP foi 2xx.
                const isError = status === 'ERROR' || status === 'FAILED' || status === 'INVALID';
                const isSent = !isError;

                if (isSent) {
                  patchState(store, {
                    sendingCode: false,
                    codeSent: true,
                    lookupStatus: status || store.lookupStatus() || 'MFA_REQUIRED',
                    info: `Codigo enviado por ${store.selectedChannel() === 'sms' ? 'SMS' : 'email'}.`,
                  });
                  return;
                }

                patchState(store, {
                  sendingCode: false,
                  error: 'Nao foi possivel iniciar a validacao MFA para este CPF.',
                });
              },
              error: () => {
                patchState(store, {
                  sendingCode: false,
                  error: 'Falha ao enviar o codigo de validacao.',
                });
              },
            })
          )
        )
      )
    ),

    verifyCode: rxMethod<{cpf: string}>(
      pipe(
        tap(() => {
          patchState(store, {
            verifyingCode: true,
            error: null,
          });
        }),
        switchMap(({cpf}) =>
          mfaAuth.verifyMfaCode(cpf, store.code()).pipe(
            tapResponse({
              next: (session) => {
                if (!session?.accessToken) {
                  patchState(store, {
                    verifyingCode: false,
                    error: 'Nao foi possivel validar o codigo informado.',
                  });
                  return;
                }

                patchState(store, {
                  ...initialState,
                  session,
                });
              },
              error: () => {
                patchState(store, {
                  verifyingCode: false,
                  error: 'Codigo invalido ou expirado.',
                });
              },
            })
          )
        )
      )
    ),
  }))
);
