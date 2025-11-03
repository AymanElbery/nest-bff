import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-callback',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './callback.component.html',
    styleUrls: ['./callback.component.css']
})
export class CallbackComponent implements OnInit {
    ngOnInit(): void {
        // The actual OAuth callback is handled by the BFF
        // This component just shows a loading state
    }
}