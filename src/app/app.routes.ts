import { Routes } from '@angular/router';
import { TimeSchedulerComponent } from './time-scheduler/time-scheduler.component';

export const routes: Routes = [
    { path: '', redirectTo: 'home', pathMatch: 'full' },
    { path: '', component: TimeSchedulerComponent },
];
