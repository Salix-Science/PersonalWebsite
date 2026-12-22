close all; clc;
fs = 44100; %Sampling rate
rng(0); %Makes the white noise the same for all my trials
x = randn(44100*10, 1); %white noise generator. Replaced with x = load('ProjectData4.mat'); signal = x.X; for music
signal = x;
%%
%You can change the gains here.
GLP = 0; %Bass1 Gain (dB)
GBP1 = 0; %Bass 2 Gain (dB)
GBP2 = 0; %Midrange Gain (dB)
GHP = 0;  %Treble Gain (dB)
%%
%Lowpass
Wp_LP = 100; Ws_LP = 200;
Rp_LP = 3; Rs_LP = 30;
[n_LP, Wn_LP] = cheb1ord(Wp_LP/(fs/2), Ws_LP/(fs/2), Rp_LP, Rs_LP);
[b_LP,a_LP] = cheby1(n_LP,Rp_LP,Wn_LP);

lowpassOut=filter(b_LP,a_LP,signal);

%I used these console printouts in order to debug. It helped me catch
%issues with forgetting to update variables. It also looks cool.
fprintf('Lowpass Filter\n');
fprintf('Wp = %d Hz    Ws = %d Hz\nRp = %d dB     Rs = %d dB\n', Wp_LP, Ws_LP, Rp_LP, Rs_LP);
fprintf('Order required: %d\n\n', n_LP);

%%
%Bandpass 1
Wp_BP1 = [75 250]; Ws_BP1 = [50 300];
Rp_BP1 = 3; Rs_BP1 = 20;
[n_BP1, Wn_BP1] = cheb1ord(Wp_BP1/(fs/2), Ws_BP1/(fs/2), Rp_BP1, Rs_BP1);
fprintf('Bandpass Filter 1\n');
fprintf('Wp = %d-%d Hz     Ws = %d-%d Hz\nRp = %d dB     Rs = %d dB\n', Wp_BP1(1), Wp_BP1(2), Ws_BP1(1), Ws_BP1(2), Rp_BP1, Rs_BP1);
fprintf('Order required: %d\n\n', 2*n_BP1);

%I couldn't use filter() for this because one of the poles landed outside
%the unit circle, likely due to just the computational rounding. So I
%looked up how to use SOS instead.
[z, p, k] = cheby1(n_BP1, Rp_BP1, Wn_BP1);
sos_BP1 = zp2sos(z, p, k);
bandpass1Out=sosfilt(sos_BP1, signal);

%%
%Bandpass 2
Wp_BP2 = [250 1500]; Ws_BP2 = [200 2000];
Rp_BP2 = 3; Rs_BP2 = 20;
[n_BP2, Wn_BP2] = cheb1ord(Wp_BP2/(fs/2), Ws_BP2/(fs/2), Rp_BP2, Rs_BP2);
[b_BP2,a_BP2] = cheby1(n_BP2,Rp_BP2,Wn_BP2);
fprintf('Bandpass Filter 2\n');
fprintf('Wp = %d-%d Hz     Ws = %d-%d Hz\nRp = %d dB     Rs = %d dB\n', Wp_BP2(1),Wp_BP2(2), Ws_BP2(1), Ws_BP2(2), Rp_BP2, Rs_BP2);
fprintf('Order required: %d\n\n', 2*n_BP2);
bandpass2Out=filter(b_BP2,a_BP2,signal);

%%
%Highpass
Wp_HP = 1500; Ws_HP = 1000;
Rp_HP = 3; Rs_HP = 30;
[n_HP, Wn_HP] = cheb1ord(Wp_HP/(fs/2), Ws_HP/(fs/2), Rp_HP, Rs_HP);
[b_HP,a_HP] = cheby1(n_HP,Rp_HP,Wn_HP, 'high');

highpassOut=filter(b_HP,a_HP,signal);
fprintf('Highpass Filter\n');
fprintf('Wp = %d Hz    Ws = %d Hz\nRp = %d dB     Rs = %d dB\n', Wp_HP, Ws_HP, Rp_HP, Rs_HP);
fprintf('Order required: %d\n\n', n_HP);


%%
%Figures of the frequency responses of the filters. The freqz() command I
%learned in the examples from the MATLAB Help Center for cheb1ord()
figure; freqz(b_LP, a_LP, 11000, fs);
figure; freqz(sos_BP1, 11000, fs);
figure; freqz(b_BP2, a_BP2, 11000, fs);
figure; freqz(b_HP, a_HP, 11000, fs);

%%
final = (10^(GLP/20) * lowpassOut) + (10^(GBP1/20) * bandpass1Out) + (10^(GBP2 /20) * bandpass2Out) + (10^(GHP/20) * highpassOut);
[Pin,  f] = pwelch(mean(signal,2), 8192, [], [], fs); %Averaged to make stereo mono
[Pout, ~] = pwelch(mean(final,2),  8192, [], [], fs); %Averaged to make stereo mono
figure; plot(f, 10*log10(Pin), f, 10*log10(Pout)); legend('Input','Output'); grid on; xlim([20 fs/2]); xlabel('Frequency (Hz)'); ylabel('Power Spectral Density (dB/Hz)');
title('White Noise: Flat-EQ'); set(gca,'XScale','log') %PSD plot
idx = round(size(signal,1)/2) + (1:round(0.03*fs)); %sets the time for 30ms in the middle of the track
t = (idx - 1) / fs;  
figure; plot(t,mean(signal(idx,:), 2), t,mean(final(idx,:), 2)); legend('Input','Output'); grid on; xlabel('Time (s)'); ylabel('Amplitude');
title('White Noise: Flat-EQ'); axis tight; %Amplitude plot of 30ms from the middle of the audio

audiowrite('EQ0WhiteNoise_Pichardo.wav',final/max(abs(final)),fs,'BitsPerSample',16); %Wav file generation with normalized audio